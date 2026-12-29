import { create } from "zustand";
import {
  getReceiptSettings,
  updateReceiptSettings,
} from "@/database/receipt-settings.repository";
import type { ReceiptSettings, ReceiptSettingsInput } from "@/types/domain";

type ReceiptSettingsState = {
  settings: ReceiptSettings | null;
  isLoading: boolean;
  error: string | null;
  load: (shopId: string) => Promise<ReceiptSettings>;
  save: (
    shopId: string,
    input: ReceiptSettingsInput,
  ) => Promise<ReceiptSettings>;
};

export const useReceiptSettingsStore = create<ReceiptSettingsState>((set) => ({
  settings: null,
  isLoading: false,
  error: null,
  load: async (shopId) => {
    set({ isLoading: true, error: null });
    try {
      const settings = await getReceiptSettings(shopId);
      set({ settings, isLoading: false });
      return settings;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to load receipt settings.";
      set({ isLoading: false, error: message });
      throw error;
    }
  },
  save: async (shopId, input) => {
    set({ isLoading: true, error: null });
    try {
      const settings = await updateReceiptSettings(shopId, input);
      set({ settings, isLoading: false });
      return settings;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to save receipt settings.";
      set({ isLoading: false, error: message });
      throw error;
    }
  },
}));
