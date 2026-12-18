import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ask, get, getToken, SESSION_ENDED, setToken } from "./lib/api";
import type { Company, Meta, User } from "./types";

/** Sama dengan HR_READ_ROLES dan HR_WRITE_ROLES di agro-api. Server tetap memeriksa sendiri. */
const READ = ["HR", "SUPER_ADMIN", "DIRECTOR"];
const WRITE = ["HR", "SUPER_ADMIN"];

type Session = {
  user: User | null;
  meta: Meta | null;
  /** Sedang memeriksa token yang tersimpan. */
  checking: boolean;
  error: string;
  allowed: boolean;
  canWrite: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [checking, setChecking] = useState(!!getToken());
  const [error, setError] = useState("");

  const enter = async (next: User) => {
    setMeta(READ.includes(next.role_code) ? await get<Meta>("/hr/meta") : null);
    setUser(next);
  };

  useEffect(() => {
    const end = () => { setUser(null); setMeta(null); };
    window.addEventListener(SESSION_ENDED, end);
    if (getToken()) {
      get<any>("/me", true)
        .then(({ user: me }) => enter({ id: me.id, name: me.data.name, role: me.role, role_code: me.roleCode }))
        .catch((reason) => setError(reason.status === 401 ? "" : reason.message))
        .finally(() => setChecking(false));
    }
    return () => window.removeEventListener(SESSION_ENDED, end);
  }, []);

  const value = useMemo<Session>(() => ({
    user, meta, checking, error,
    allowed: !!user && READ.includes(user.role_code),
    canWrite: !!user && WRITE.includes(user.role_code),
    login: async (username, password) => {
      setToken(null);
      const json = await ask<any>("/login", { username, password });
      setToken(json.token);
      setError("");
      await enter(json.user);
    },
    logout: () => {
      // Token dicabut di server; kalau gagal pun browser ini tetap keluar.
      ask("/logout", {}).catch(() => undefined);
      setToken(null);
      setUser(null);
      setMeta(null);
    },
  }), [user, meta, checking, error]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession harus di dalam SessionProvider");
  return session;
}

export function useCompanies(): { list: Company[]; code: (id: number) => string } {
  const list = useSession().meta?.entities ?? [];
  return { list, code: (id) => list.find((company) => company.id === id)?.code ?? "—" };
}
