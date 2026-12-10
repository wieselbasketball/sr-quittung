import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ExportStatus, FeeRule, Game, Receipt, Team, Trainer, User } from '../types';
import { LocalStore, type DataStore } from './store';

interface AppDataValue {
  ready: boolean;
  feeRules: FeeRule[];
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
  saveTeamsAndTrainers(teams: Team[], trainers: Trainer[]): Promise<void>;
  saveReceipt(r: Receipt): Promise<void>;
  deleteReceipt(nr: string): Promise<void>;
  setReceiptStatus(nr: string, s: ExportStatus): Promise<void>;
}

const Ctx = createContext<AppDataValue | null>(null);
const SESSION_KEY = 'srq:user';

export function AppDataProvider({ children, store: given }: { children: ReactNode; store?: DataStore }) {
  const [store] = useState<DataStore>(() => given ?? new LocalStore());
  const [ready, setReady] = useState(false);
  const [feeRules, setFeeRules] = useState<FeeRule[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [userId, setUserId] = useState<string | null>(() => {
    try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; }
  });

  useEffect(() => {
    Promise.all([store.getFeeRules(), store.getTeams(), store.getTrainers(), store.getGames(), store.getReceipts()])
      .then(([f, t, tr, g, r]) => {
        setFeeRules(f); setTeams(t); setTrainers(tr); setGames(g); setReceipts(r); setReady(true);
      });
  }, [store]);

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
    (id: string) => teams.find((t) => t.id === id) ?? { id, name: id, liga: '', kategorie: '' },
    [teams],
  );

  const reloadReceipts = useCallback(async () => setReceipts(await store.getReceipts()), [store]);

  const value: AppDataValue = {
    ready, feeRules, teams, trainers, games, receipts, user, login, logout, visibleTeamIds, team,
    async saveFeeRules(rules) { await store.saveFeeRules(rules); setFeeRules(rules); },
    async saveTeamsAndTrainers(t, tr) {
      await store.saveTeams(t); await store.saveTrainers(tr); setTeams(t); setTrainers(tr);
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
