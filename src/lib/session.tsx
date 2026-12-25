"use client";
import { ConvexProviderWithAuth, ConvexReactClient, useConvexAuth, useMutation } from "convex/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../../convex/_generated/api";
import { signOut as leaveGoogle, watchPerson, type Person } from "./auth";
import { dropAll, timezone } from "./browser";
import { flush, openOutbox, useOutbox } from "./outbox";
import { stopReminders } from "./push";
import { errorText, toast } from "./toast";

// Unsent ticks are already safe on the phone, so Convex's "Leave site?" warning would only scare people closing the app offline.
const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!, { unsavedChangesWarning: false });
const PersonContext = createContext<{ person: Person | null; loading: boolean }>({ person: null, loading: true });

function useGoogleAuth() {
  const { person, loading } = useContext(PersonContext);
  const fetchAccessToken = useCallback(async ({ forceRefreshToken }: { forceRefreshToken: boolean }) => {
    try { return person ? await person.token(forceRefreshToken) : null; } catch { return null; }
  }, [person]);
  return useMemo(() => ({ isLoading: loading, isAuthenticated: Boolean(person), fetchAccessToken }), [loading, person, fetchAccessToken]);
}

const SessionContext = createContext<{ uid: string | null; loading: boolean; ready: boolean; problem: string | null; retry: () => void }>({ uid: null, loading: true, ready: false, problem: null, retry: () => {} });
/** `uid` is who is signed in on this phone. `ready` means the server knows them too, so changes can be saved. */
export const useSession = () => useContext(SessionContext);

function Account({ children }: { children: ReactNode }) {
  const { person, loading } = useContext(PersonContext);
  const { isAuthenticated } = useConvexAuth();
  const register = useMutation(api.account.signIn);
  const tick = useMutation(api.checkIns.tick);
  const undo = useMutation(api.checkIns.undo);
  const waiting = useOutbox();
  const uid = person?.uid ?? null;
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const ready = Boolean(uid) && isAuthenticated && readyFor === uid;

  useEffect(() => { openOutbox(uid ?? ""); }, [uid]);
  useEffect(() => {
    if (!uid || !isAuthenticated) return;
    let current = true;
    register({ timezone: timezone() }).then(() => { if (current) { setReadyFor(uid); setProblem(null); } }, (error) => { if (current) setProblem(errorText(error)); });
    return () => { current = false; };
  }, [uid, isAuthenticated, register, attempt]);
  useEffect(() => {
    if (!ready || !waiting.length) return;
    void flush((entry) => entry.size ? tick({ goalId: entry.goalId as never, day: entry.day, size: entry.size }) : undo({ goalId: entry.goalId as never, day: entry.day }), toast);
  }, [ready, waiting, tick, undo]);

  const value = useMemo(() => ({ uid, loading, ready, problem, retry: () => { setProblem(null); setAttempt((count) => count + 1); } }), [uid, loading, ready, problem]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function Session({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ person: Person | null; loading: boolean }>({ person: null, loading: true });
  useEffect(() => watchPerson((person) => setState((old) => (old.person?.uid === person?.uid && !old.loading ? old : { person, loading: false }))), []);
  return (
    <PersonContext.Provider value={state}>
      <ConvexProviderWithAuth client={convex} useAuth={useGoogleAuth}>
        <Account>{children}</Account>
      </ConvexProviderWithAuth>
    </PersonContext.Provider>
  );
}

/** Reminders for this phone are turned off first, so the next person to use it doesn't get yours. */
export async function signOut(unsubscribe: (endpoint: string) => Promise<unknown>) {
  await stopReminders(unsubscribe);
  dropAll();
  await leaveGoogle();
  window.location.replace("/");
}
