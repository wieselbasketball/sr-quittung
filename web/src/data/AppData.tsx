import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ExportStatus, FeeRule, Game, Receipt, Team, Trainer, User } from '../types';
import { LocalStore, type DataStore, type TeamSettings } from './store';

interface AppDataValue {
  ready: boolean;
  /** Fehler beim Laden des Spielplans (App läuft dann ohne Spiele) */
  loadError: string | null;
  spielplanStand: string | null;
  feeRules: FeeRule[];
  /** Mannschaften aus dem Spielplan, mit Vereinseinstellungen (Kategorie) */
  teams: Team[];
  trainers: Trainer[];
  games: Game[];
  receipts: Receipt[];
  user: User | null;
  login(user: User): void;
  logout(): void;
  /** Team-IDs, die der angemeldete Nutzer sehen darf */
  visibleTeamIds: string[];
  team(id: string): Team;
  saveFeeRules(rules: FeeRule[]): Promise<void>;
  saveTeamsAndTrainers(settings: TeamSettings, trainers: Trainer[]): Promise<void>;
  saveReceipt(r: Receipt): Promise<void>;
  deleteReceipt(nr: string): Promise<void>;
  setReceiptStatus(nr: string, s: ExportStatus): Promise<void>;
}

const Ctx = createContext<AppDataValue | null>(null);
const SESSION_KEY = 'srq:user';

export function AppDataProvider({ children, store: given }: { children: ReactNode; store?: DataStore }) {
  const [store] = useState<DataStore>(() => given ?? new LocalStore());
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stand, setStand] = useState<string | null>(null);
  const [feeRules, setFeeRules] = useState<FeeRule[]>([]);
  const [planTeams, setPlanTeams] = useState<Team[]>([]);
  const [settings, setSettings] = useState<TeamSettings>({});
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [userId, setUserId] = useState<string | null>(() => {
    try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; }
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      const [f, s, tr, r] = await Promise.all([store.getFeeRules(), store.getTeamSettings(), store.getTrainers(), store.getReceipts()]);
      if (!alive) return;
      setFeeRules(f); setSettings(s); setTrainers(tr); setReceipts(r);
      try {
        const plan = await store.getSpielplan();
        if (!alive) return;
        setPlanTeams(plan.teams); setGames(plan.games); setStand(plan.stand);
      } catch (e) {
        if (alive) setLoadError(e instanceof Error ? e.message : String(e));
      }
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, [store]);

  const teams = useMemo(
    () => planTeams.map((t) => ({ ...t, kategorie: settings[t.id]?.kategorie ?? t.kategorie })),
    [planTeams, settings],
  );

  const user: User | null = useMemo(() => {
    if (userId === 'admin') return { kind: 'admin', name: 'Kassenwart' };
    const t = trainers.find((x) => x.id === userId);
    return t ? { kind: 'trainer', trainer: t } : null;
  }, [userId, trainers]);

  const login = useCallback((u: User) => {
    const id = u.kind === 'admin' ? 'admin' : u.trainer.id;
    try { sessionStorage.setItem(SESSION_KEY, id); } catch { /* ignorieren */ }
    setUserId(id);
  }, []);
  const logout = useCallback(() => {
    try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignorieren */ }
    setUserId(null);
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
    ready, loadError, spielplanStand: stand, feeRules, teams, trainers, games, receipts, user, login, logout, visibleTeamIds, team,
    async saveFeeRules(rules) { await store.saveFeeRules(rules); setFeeRules(rules); },
    async saveTeamsAndTrainers(s, tr) {
      await store.saveTeamSettings(s); await store.saveTrainers(tr); setSettings(s); setTrainers(tr);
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
