import { auth } from "@/config/firebase";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateEmail,
  updateProfile,
  type User,
} from "@firebase/auth";
import {
  provisionOwnerProfile,
  updateOwnerProfile,
} from "@/database/owner-profile.repository";
import type { OwnerProfileInput } from "@/types/domain";

export const subscribeToOwner = (listener: (user: User | null) => void) =>
  onAuthStateChanged(auth, listener);

export async function ownerLogin(
  email: string,
  password: string,
): Promise<User> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("Enter a valid email address.");
  }
  if (password.length < 6) throw new Error("Enter your password.");
  const credential = await signInWithEmailAndPassword(
    auth,
    normalizedEmail,
    password,
  );
  await provisionOwnerProfile({
    ownerUid: credential.user.uid,
    email: credential.user.email ?? normalizedEmail,
    displayName: credential.user.displayName,
  });
  return credential.user;
}

export async function updateAuthenticatedOwnerProfile(
  shopId: string,
  input: OwnerProfileInput,
) {
  const user = auth.currentUser;
  if (!user || user.uid !== shopId) {
    throw new Error("Sign in again to update the owner profile.");
  }
  const email = input.email.trim().toLowerCase();
  if (email !== (user.email ?? "").toLowerCase())
    await updateEmail(user, email);
  if ((user.displayName ?? "") !== input.ownerName.trim()) {
    await updateProfile(user, { displayName: input.ownerName.trim() });
  }
  return updateOwnerProfile(shopId, input);
}

export async function ownerLogout(): Promise<void> {
  await signOut(auth);
}

export function getOwnerShopId(user: User): string {
  return user.uid;
}

export function authErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    switch (error.code) {
      case "auth/network-request-failed":
        return "Connect to the internet to sign in for the first time.";
      case "auth/invalid-credential":
      case "auth/user-not-found":
        return "Email or password is incorrect.";
      case "auth/too-many-requests":
        return "Too many attempts. Wait a little and try again.";
    }
  }
  return error instanceof Error
    ? error.message
    : "Unable to sign in right now.";
}
