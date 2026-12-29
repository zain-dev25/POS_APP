import { create } from "zustand";
import { getShopName, saveShopName } from "@/database/settings.repository";

type SettingsState = {
  shopName: string;
  isLoading: boolean;
  load: (shopId: string) => Promise<void>;
  setShopName: (shopId: string, name: string) => Promise<void>;
};

export const useSettingsStore = create<SettingsState>((set) => ({
  shopName: "Stationery shop",
  isLoading: false,
  load: async (shopId) => {
    set({ isLoading: true });
    try {
      set({ shopName: await getShopName(shopId), isLoading: false });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },
  setShopName: async (shopId, name) => {
    await saveShopName(shopId, name);
    set({ shopName: name.trim() });
  },
}));
