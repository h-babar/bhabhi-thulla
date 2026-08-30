import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithCredential, signInWithPopup } from "firebase/auth";

import { firebaseConfig, isFirebaseConfigured } from "@/config/env";

export async function exchangeGoogleIdToken(googleIdToken: string): Promise<string> {
  if (!isFirebaseConfigured()) throw new Error("Google sign-in is not configured for this build.");
  const auth = firebaseAuth();
  const credential = GoogleAuthProvider.credential(googleIdToken);
  const result = await signInWithCredential(auth, credential);
  return result.user.getIdToken(true);
}

export async function signInWithGooglePopup(): Promise<string> {
  if (!isFirebaseConfigured()) throw new Error("Google sign-in is not configured for this build.");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const result = await signInWithPopup(firebaseAuth(), provider);
  return result.user.getIdToken(true);
}

function firebaseAuth() {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
}
