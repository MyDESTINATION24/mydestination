import { api } from './api';

export type WalletTxn = {
  _id: string;
  type: 'credit' | 'debit' | string;
  amount: number;
  description?: string;
  category?: string;
  status?: string;
  reference?: string;
  createdAt: string;
  balanceAfter?: number;
  metadata?: Record<string, any>;
};

export const walletApi = {
  wallet: (viewAs = 'user') => api.get('/wallet', { params: { viewAs } }).then((r) => r.data?.wallet || null),
  stats: (viewAs = 'user') => api.get('/wallet/stats', { params: { viewAs } }).then((r) => r.data?.stats || {}),
  balance: async (viewAs = 'user') => {
    const r = await api.get('/wallet/stats', { params: { viewAs } });
    return Number(r.data?.stats?.currentBalance ?? r.data?.wallet?.balance ?? 0);
  },
  transactions: (viewAs = 'user') =>
    api.get('/wallet/transactions', { params: { viewAs } }).then((r) => (r.data?.transactions || []) as WalletTxn[]),
  addMoney: (amount: number) => api.post('/wallet/add-money', { amount }).then((r) => r.data as { success: boolean; url: string; orderId: string }),
  verifyAddMoney: (phonepe_txn_id: string, amount?: string | number, viewAs = 'user') =>
    api.post('/wallet/verify-add-money', { phonepe_txn_id, amount, viewAs }).then((r) => r.data),
};
