import { create } from "zustand";

type SyncState = {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  setStatus: (status: Partial<Omit<SyncState, "setStatus">>) => void;
};

export const useSyncStore = create<SyncState>((set) => ({
  isOnline: false,
  isSyncing: false,
  pendingCount: 0,
  lastSyncedAt: null,
  lastError: null,
  setStatus: (status) => set(status),
}));