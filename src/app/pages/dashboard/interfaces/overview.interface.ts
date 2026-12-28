import { History } from './history.interface';
export interface DashboardOverview {
  ok: boolean;
  month: string;
  period?: 'day' | 'month';
  date?: string;
  days: number;
  branches: Array<{ id: number; name: string }>;
  scope: 'team' | 'own';
  summary: { total: number; previousTotal: number; activeUsers: number; activeDays: number };
  daily: Array<{ day: string; count: number }>;
  modules: Array<{ module: string; label: string; count: number }>;
  documents: Array<{ key: string; label: string; icon: string; count: number; previousCount: number; amount: string; previousAmount: string; currency: string }>;
  finance: Array<{ day: string; direction: 'IN' | 'OUT'; amount: string; currency: string }>;
  financeEnabled: boolean;
  histories: { data: History[]; total: number; page: number; perPage: number };
}
