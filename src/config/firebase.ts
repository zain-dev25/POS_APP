import { getAuth } from "firebase/auth";
import { firebaseApp } from "./firebase.core";

export { firebaseApp, firestore, storage } from "./firebase.core";
export const auth = getAuth(firebaseApp);
