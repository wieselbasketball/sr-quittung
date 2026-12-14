import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { ACCOUNTS, auth, roleOf, type Role } from '../firebase';
import type { ExportStatus, FeeRule, Game, Receipt, Team, Trainer, TrainerContacts, User } from '../types';
import { FirestoreStore } from './firestoreStore';
import type { DataStore, TeamSettings } from './store';

interface AppDataValue {
  /** Öffentliche Daten (Spielplan, CP) und Anmeldestatus geladen */
  ready: boolean;
  /** Fehler beim Laden des Spielplans (App läuft dann ohne Spiele) */
  loadError: string | null;
  spielplanStand: string | null;
  /** Control Panel nicht erreichbar: dann nur in der App angelegte Trainer */
  cpError: string | null;
  /** Mit welchem Konto angemeldet (null = nicht angemeldet) */
  role: Role | null;
  /** Vereinsdaten aus Firestore geladen (nach der Anmeldung) */
  dataReady: boolean;
  dataError: string | null;
  feeRules: FeeRule[];
  /** Mannschaften aus dem Spielplan, mit Vereinseinstellungen (Kategorie) */
  teams: Team[];
  trainers: Trainer[];
  games: Game[];
  receipts: Receipt[];
  /** Angemeldeter Nutzer; beim Trainer-Konto erst, wenn ein Name gewählt ist */
  user: User | null;
  signIn(role: Role, password: string): Promise<void>;
  chooseTrainer(id: string): void;
  logout(): void;
  /** Team-IDs, die der angemeldete Nutzer sehen darf */
  visibleTeamIds: string[];
  team(id: string): Team;
  saveFeeRules(rules: FeeRule[]): Promise<void>;
  /** Trainer-ID -> easyVerein-Kontakt (nur für Admin relevant) */
  trainerContacts: TrainerContacts;
  saveTeamsAndTrainers(settings: TeamSettings, manualTrainers: Trainer[], contacts: TrainerContacts): Promise<void>;
  saveReceipt(r: Receipt): Promise<void>;
  deleteReceipt(nr: string): Promise<void>;
  setReceiptStatus(nr: string, s: ExportStatus): Promise<void>;
}

const Ctx = createContext<AppDataValue | null>(null);
const TRAINER_KEY = 'srq:trainer';
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function AppDataProvider({ children, store: given }: { children: ReactNode; store?: DataStore }) {
  const roleRef = useRef<Role | null>(null);
  const [store] = useState<DataStore>(() => given ?? new FirestoreStore(() => roleRef.current === 'admin'));
  const [authKnown, setAuthKnown] = useState(false);
  const [publicReady, setPublicReady] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stand, setStand] = useState<string | null>(null);
  const [planTeams, setPlanTeams] = useState<Team[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [cpTrainers, setCpTrainers] = useState<Trainer[]>([]);
  const [cpError, setCpError] = useState<string | null>(null);

  const [dataReady, setDataReady] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [feeRules, setFeeRules] = useState<FeeRule[]>([]);
  const [settings, setSettings] = useState<TeamSettings>({});
  const [manualTrainers, setManualTrainers] = useState<Trainer[]>([]);
  const [trainerContacts, setTrainerContacts] = useState<TrainerContacts>({});
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [trainerId, setTrainerId] = useState<string | null>(() => {
    try { return localStorage.getItem(TRAINER_KEY); } catch { return null; }
  });

  // Öffentliche Daten: Spielplan und Trainer aus dem CP
  useEffect(() => {
    let alive = true;
    store.getSpielplan()
      .then((plan) => {
        if (!alive) return;
        setPlanTeams(plan.teams); setGames(plan.games); setStand(plan.stand);
        setCpTrainers(plan.cpTrainers ?? []); setCpError(plan.cpError);
      })
      .catch((e) => { if (alive) setLoadError(msg(e)); })
      .finally(() => { if (alive) setPublicReady(true); });
    return () => { alive = false; };
  }, [store]);

  // Anmeldung: Firebase merkt sich die Sitzung auf dem Gerät
  useEffect(() => onAuthStateChanged(auth, (u) => {
    const r = roleOf(u?.email);
    roleRef.current = r;
    setRole(r);
    setAuthKnown(true);
  }), []);

  // Vereinsdaten nach der Anmeldung laden
  useEffect(() => {
    if (!role) { setDataReady(false); setReceipts([]); return; }
    let alive = true;
    setDataError(null);
    Promise.all([store.getFeeRules(), store.getTeamSettings(), store.getManualTrainers(), store.getReceipts(),
      role === 'admin' ? store.getTrainerContacts() : Promise.resolve({} as TrainerContacts)])
      .then(([f, s, mt, r, tc]) => {
        if (!alive) return;
        setFeeRules(f); setSettings(s); setManualTrainers(mt); setReceipts(r); setTrainerContacts(tc); setDataReady(true);
      })
      .catch((e) => { if (alive) setDataError(msg(e)); });
    return () => { alive = false; };
  }, [role, store]);

  const teams = useMemo(
    () => planTeams.map((t) => ({ ...t, kategorie: settings[t.id]?.kategorie ?? '', kontoId: settings[t.id]?.kontoId })),
    [planTeams, settings],
  );
  const trainers = useMemo(() => [...cpTrainers, ...manualTrainers], [cpTrainers, manualTrainers]);

  const user: User | null = useMemo(() => {
    if (role === 'admin') return { kind: 'admin', name: 'Kassenwart' };
    if (role !== 'trainer') return null;
    const t = trainers.find((x) => x.id === trainerId);
    return t ? { kind: 'trainer', trainer: t } : null;
  }, [role, trainerId, trainers]);

  const signIn = useCallback(async (r: Role, password: string) => {
    await signInWithEmailAndPassword(auth, ACCOUNTS[r], password);
  }, []);
  const chooseTrainer = useCallback((id: string) => {
    try { localStorage.setItem(TRAINER_KEY, id); } catch { /* ignorieren */ }
    setTrainerId(id);
  }, []);
  const logout = useCallback(() => {
    try { localStorage.removeItem(TRAINER_KEY); } catch { /* ignorieren */ }
    setTrainerId(null);
    void signOut(auth);
  }, []);

  const visibleTeamIds = useMemo(
    () => (!user ? [] : user.kind === 'admin' ? teams.map((t) => t.id) : user.trainer.teamIds),
    [user, teams],
  );
  const team = useCallback(
    (id: string) => teams.find((t) => t.id === id) ?? { id, name: `Team ${id}`, ligen: [], kategorie: '' },
    [teams],
  );

  const reloadReceipts = useCallback(async () => setReceipts(await store.getReceipts()), [store]);

  const value: AppDataValue = {
    ready: authKnown && publicReady, loadError, spielplanStand: stand, cpError, role, dataReady, dataError,
    feeRules, teams, trainers, games, receipts, user, trainerContacts, signIn, chooseTrainer, logout, visibleTeamIds, team,
    async saveFeeRules(rules) { await store.saveFeeRules(rules); setFeeRules(rules); },
    async saveTeamsAndTrainers(s, mt, tc) {
      await store.saveTeamSettings(s); await store.saveManualTrainers(mt); await store.saveTrainerContacts(tc);
      setSettings(s); setManualTrainers(mt); setTrainerContacts(tc);
    },
    async saveReceipt(r) { await store.saveReceipt(r); await reloadReceipts(); },
    async deleteReceipt(nr) { await store.deleteReceipt(nr); await reloadReceipts(); },
    async setReceiptStatus(nr, s) { await store.setReceiptStatus(nr, s); await reloadReceipts(); },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppDataValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData außerhalb von AppDataProvider');
  return v;
}
