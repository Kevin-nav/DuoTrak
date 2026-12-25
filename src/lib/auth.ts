"use client";
/** The only file that talks to Google sign-in (through Firebase). */
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, onIdTokenChanged, signInWithPopup, signInWithRedirect, signOut as leave } from "firebase/auth";

const auth = () =>
  getAuth(getApps().length ? getApp() : initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  }));

export type Person = { uid: string; token: (refresh: boolean) => Promise<string> };
export const watchPerson = (tell: (person: Person | null) => void) =>
  onIdTokenChanged(auth(), (user) => tell(user ? { uid: user.uid, token: (refresh) => user.getIdToken(refresh) } : null), () => tell(null));

/** Resolves to a message for the person, or null when it worked or they closed the window themselves. */
export async function signInWithGoogle(): Promise<string | null> {
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth(), google);
    return null;
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return null;
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth(), google);
      return null;
    }
    return code === "auth/network-request-failed" ? "No internet right now. Try again in a moment." : "Google sign-in didn't work. Please try again.";
  }
}
export const signOut = () => leave(auth());
