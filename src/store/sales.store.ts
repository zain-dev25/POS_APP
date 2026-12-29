import { create } from "zustand";
import { completeSale, listSales } from "@/database/sales.repository";
import type { SaleInput, SaleReceipt } from "@/types/domain";

type SalesState = {
  receipts: SaleReceipt[];
  lastReceipt: SaleReceipt | null;
  isLoading: boolean;
  error: string | null;
  load: (shopId: string) => Promise<void>;
  complete: (shopId: string, input: SaleInput) => Promise<SaleReceipt>;
};

export const useSalesStore = create<SalesState>((set, get) => ({
  receipts: [],
  lastReceipt: null,
  isLoading: false,
  error: null,
  load: async (shopId) => {
    set({ isLoading: true, error: null });
    try {
      const receipts = await listSales(shopId);
      set({ receipts, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : "Unable to load sales.",
      });
      throw error;
    }
  },
  complete: async (shopId, input) => {
    const receipt = await completeSale(shopId, input);
    set((state) => ({
      lastReceipt: receipt,
      receipts: [
        receipt,
        ...state.receipts.filter((item) => item.id !== receipt.id),
      ],
    }));
    void get()
      .load(shopId)
      .catch(() => undefined);
    return receipt;
  },
}));
