import { initializeDatabase } from "@/database/database";
import { getOwnerProfile } from "@/database/owner-profile.repository";
import { seedDefaultSettings } from "@/database/seed";
import { subscribeToOwner } from "@/services/auth.service";
import { useAuthStore } from "@/store/auth.store";
import { useSettingsStore } from "@/store/settings.store";
import { useOwnerProfileStore } from "@/store/owner-profile.store";
import { colors } from "@/theme";
import { Stack } from "expo-router";
import { SQLiteProvider, useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

function AppNavigator() {
  const db = useSQLiteContext();
  const setUser = useAuthStore((state) => state.setUser);
  const user = useAuthStore((state) => state.user);
  const loadSettings = useSettingsStore((state) => state.load);
  const setOwnerProfile = useOwnerProfileStore((state) => state.setProfile);

  useEffect(() => {
    let generation = 0;
    const unsubscribe = subscribeToOwner((authUser) => {
      const currentGeneration = ++generation;
      if (!authUser) {
        setOwnerProfile(null);
        setUser(null);
        return;
      }
      void getOwnerProfile(authUser.uid)
        .then((profile) => {
          if (currentGeneration !== generation) return;
          setOwnerProfile(profile);
          setUser(profile ? authUser : null);
        })
        .catch(() => {
          if (currentGeneration !== generation) return;
          setOwnerProfile(null);
          setUser(null);
        });
    });
    return () => {
      generation += 1;
      unsubscribe();
    };
  }, [setOwnerProfile, setUser]);
  useEffect(() => {
    if (!user) return;
    void seedDefaultSettings(db, user.uid)
      .then(() => loadSettings(user.uid))
      .catch(() => undefined);
  }, [db, loadSettings, user]);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          headerShown: false,
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SQLiteProvider
      databaseName="stationery-pos.db"
      onInit={initializeDatabase}
    >
      <AppNavigator />
    </SQLiteProvider>
  );
}
