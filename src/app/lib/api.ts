// Klien untuk agro-api. Semua data HR Hub ada di server; browser hanya menyimpan token.
import { useCallback, useEffect, useState } from "react";

const BASE = (import.meta.env.VITE_API_URL || "http://localhost:3002/api").replace(/\/$/, "");
/** Web PPIC & Finance, tempat Fund Request dan Payment Request berada. */
export const AGRO_WEB_URL = (import.meta.env.VITE_AGRO_WEB_URL || "https://app.nbsvworldwide.com").replace(/\/$/, "");

const TOKEN_KEY = "hr_hub_token";
const CHANGED = "hr-data-changed";
export const SESSION_ENDED = "hr-session-ended";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public errors: Record<string, string> = {}, public data?: any) {
    super(message);
  }
}
export const messageOf = (error: unknown) => error instanceof Error ? error.message : "Terjadi kesalahan";

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  const token = getToken();
  const form = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined && !form ? { "Content-Type": "application/json" } : {}),
      },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Server tidak dapat dihubungi. Periksa koneksi lalu coba lagi.");
  }
  if (response.ok) return response;
  const json = await response.json().catch(() => null);
  if (response.status === 401 && token) {
    setToken(null);
    window.dispatchEvent(new Event(SESSION_ENDED));
  }
  throw new ApiError(response.status, json?.message || `Permintaan gagal (${response.status})`, json?.errors, json?.data);
}

/** GET; `raw` mengembalikan seluruh isi jawaban, bukan hanya `data`. */
export async function get<T = any>(path: string, raw = false): Promise<T> {
  const json = await (await request("GET", path)).json();
  return raw ? json : json.data;
}

/** Ubah data di server, lalu minta semua daftar yang sedang tampil memuat ulang. */
export async function send<T = any>(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const json = await (await request(method, path, body)).json();
  window.dispatchEvent(new Event(CHANGED));
  return json.data;
}
/** POST yang tidak mengubah apa pun (login, pratinjau impor). */
export async function ask<T = any>(path: string, body: unknown): Promise<T> {
  return (await request("POST", path, body)).json();
}

/** Tautan biasa tidak membawa token, jadi berkas diambil dulu baru diserahkan ke browser. */
export const fetchBlob = async (path: string) => (await request("GET", path)).blob();
export function saveBlob(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** CSV untuk Excel. Awalan ' mencegah isi sel dijalankan sebagai rumus. */
export function saveCsv(name: string, rows: (string | number | null | undefined)[][]) {
  const cell = (value: string | number | null | undefined) => {
    const text = String(value ?? "");
    const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  saveBlob(new Blob([`\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`], { type: "text/csv;charset=utf-8" }), name);
}

export type Loaded<T> = { data: T | null; loading: boolean; error: string; reload: () => void };

/** Muat satu alamat, dan muat ulang setiap kali ada data yang berubah. `null` = jangan muat. */
export function useApi<T = any>(path: string | null): Loaded<T> {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string }>({ path: null, data: null, error: "" });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);
  useEffect(() => {
    window.addEventListener(CHANGED, reload);
    return () => window.removeEventListener(CHANGED, reload);
  }, [reload]);
  useEffect(() => {
    if (!path) return;
    let current = true; // jawaban lama tidak boleh menimpa yang baru
    get<T>(path).then(
      (data) => { if (current) setState({ path, data, error: "" }); },
      (error) => { if (current) setState((previous) => ({ path, data: previous.path === path ? previous.data : null, error: messageOf(error) })); },
    );
    return () => { current = false; };
  }, [path, tick]);
  const fresh = state.path === path;
  return { data: fresh ? state.data : null, loading: !!path && !fresh, error: fresh ? state.error : "", reload };
}
