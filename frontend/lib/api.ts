import "server-only"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

const API = process.env.API_URL!
if (!API) throw new Error("API_URL is not defined")

export type FieldError = { field: string; message: string }

/**
 * Error dari backend. Backend selalu membalas:
 *   { "error": { "code": "KODE", "message": "Pesan untuk pengguna", "fields"?: [...] } }
 * `message` aman ditampilkan langsung ke pengguna; `code` dipakai untuk logika.
 */
export class ApiError extends Error {
    constructor(
        public status: number,
        public code: string,
        message: string,
        public fields: FieldError[] = [],
    ){
        super(message)
        this.name = "ApiError"
    }
}

const DEFAULT_MESSAGE = "Terjadi kesalahan, coba lagi."

function parseError(status: number, data: unknown, statusText: string): ApiError {
    const err = (data as { error?: { code?: unknown; message?: unknown; fields?: unknown } } | null)?.error
    if (err && typeof err.message === "string") {
        const fields = Array.isArray(err.fields) ? (err.fields as FieldError[]) : []
        return new ApiError(status, typeof err.code === "string" ? err.code : "UNKNOWN", err.message, fields)
    }
    // Bukan format backend (mis. proxy/jaringan): pakai pesan umum.
    return new ApiError(status, "UNKNOWN", statusText || DEFAULT_MESSAGE)
}

/** Ubah error apa pun menjadi pesan yang aman untuk ditampilkan. */
export function errorMessage(e: unknown, fallback = DEFAULT_MESSAGE): string {
    if (e instanceof ApiError) return e.message
    return fallback
}

type Opts = Omit<RequestInit, "body" | "headers"> & {
    json?: unknown
    form?: FormData
    urlencoded?: Record<string, string>
    auth?: boolean
}

export async function apiFetch<T = unknown>(path: string, opts: Opts = {}): Promise<T> {
  const { json, form, urlencoded, auth = true, ...init } = opts;
  const headers = new Headers();
  let body: BodyInit | undefined;

  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  } else if (form) {
    body = form; // jangan set Content-Type, boundary diisi otomatis
  } else if (urlencoded) {
    body = new URLSearchParams(urlencoded); // Content-Type otomatis
  }

  if (auth) {
    const token = (await cookies()).get("access_token")?.value;
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API}/api/v1${path}`, { cache: "no-store", ...init, headers, body });

  // Token kedaluwarsa/palsu: Server Component tidak boleh menghapus cookie,
  // jadi arahkan ke route handler yang menghapusnya.
  if (res.status === 401 && auth) redirect("/api/auth/clear");

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    console.error(`[API ERROR] ${init.method || "GET"} ${path} -> ${res.status}:`, data);
    throw parseError(res.status, data, res.statusText);
  }
  return res.status === 204 ? (null as T) : ((await res.json()) as T);
}