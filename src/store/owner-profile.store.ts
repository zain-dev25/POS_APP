import { create } from "zustand";
import { getOwnerProfile } from "@/database/owner-profile.repository";
import { updateAuthenticatedOwnerProfile } from "@/services/auth.service";
import { useSettingsStore } from "@/store/settings.store";
import type { OwnerProfile, OwnerProfileInput } from "@/types/domain";

type OwnerProfileState = {
  profile: OwnerProfile | null;
  isLoading: boolean;
  error: string | null;
  load: (shopId: string) => Promise<OwnerProfile | null>;
  save: (shopId: string, input: OwnerProfileInput) => Promise<OwnerProfile>;
  setProfile: (profile: OwnerProfile | null) => void;
};

export const useOwnerProfileStore = create<OwnerProfileState>((set) => ({
  profile: null,
  isLoading: false,
  error: null,
  setProfile: (profile) => set({ profile }),
  load: async (shopId) => {
    set({ isLoading: true, error: null });
    try {
      const profile = await getOwnerProfile(shopId);
      set({ profile, isLoading: false });
      return profile;
    } catch (error) {
      set({
        isLoading: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to load owner profile.",
      });
      throw error;
    }
  },
  save: async (shopId, input) => {
    set({ isLoading: true, error: null });
    try {
      const profile = await updateAuthenticatedOwnerProfile(shopId, input);
      await useSettingsStore.getState().setShopName(shopId, profile.shopName);
      set({ profile, isLoading: false });
      return profile;
    } catch (error) {
      set({
        isLoading: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to save owner profile.",
      });
      throw error;
    }
  },
}));
