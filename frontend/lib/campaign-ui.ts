// Helper tampilan kampanye yang aman dipakai di client component
// (lib/data.ts bersifat server-only, jadi helper tidak diletakkan di sana).
import type { Campaign, CampaignPhoto, CampaignStatus, PublicLedgerEntry } from "./data";

export const FALLBACK_PHOTO = "/bg-masjid.jpg";

/** Foto backend (/uploads/...) disajikan lewat rewrite Next, jadi dilewatkan apa adanya. */
export function isBackendPhoto(src: string) {
  return src.startsWith("/uploads/");
}

export function contextPhoto(c: Pick<Campaign, "photos">): CampaignPhoto | undefined {
  return c.photos?.find((p) => p.kind === "context");
}

export function damagePhotos(c: Pick<Campaign, "photos">): CampaignPhoto[] {
  return c.photos?.filter((p) => p.kind === "damage") ?? [];
}

/** Foto sampul: foto konteks masjid, lalu foto kerusakan pertama, lalu placeholder. */
export function coverPhoto(c: Pick<Campaign, "photos">): string {
  return contextPhoto(c)?.url ?? damagePhotos(c)[0]?.url ?? FALLBACK_PHOTO;
}

export function formatPercent(p: number | null | undefined, digits = 1): string {
  if (p == null) return "-";
  return `${(p * 100).toFixed(digits)}%`;
}

export const STATUS_LABEL: Record<CampaignStatus, string> = {
  pending: "Menunggu Verifikasi",
  active: "Aktif",
  rejected: "Ditolak",
  funded: "Dana Terpenuhi",
};

export const REJECTED_BY_LABEL: Record<"model_a" | "model_b", string> = {
  model_a: "Model A (verifikasi foto masjid)",
  model_b: "Model B (deteksi kerusakan)",
};

/** Backend mengirim datetime UTC tanpa zona (mis. 2026-12-08T01:02:03); tandai sebagai UTC. */
export function parseApiDate(value: string): Date {
  return new Date(/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`);
}

export function formatDateTimeWIB(value: string): string {
  const d = parseApiDate(value);
  const date = new Intl.DateTimeFormat("id-ID", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
  }).format(d);
  const time = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta",
  }).format(d);
  return `${date}, ${time} WIB`;
}

export function formatRupiah(num: number): string {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(num);
}

export function isInflow(entry: Pick<PublicLedgerEntry, "transaction_type">): boolean {
  return entry.transaction_type.toUpperCase() === "DONATION";
}

export function ledgerSummary(entries: PublicLedgerEntry[]) {
  let inflow = 0;
  let outflow = 0;
  let donations = 0;
  for (const e of entries) {
    if (isInflow(e)) {
      inflow += e.amount;
      donations += 1;
    } else {
      outflow += e.amount;
    }
  }
  return { inflow, outflow, balance: inflow - outflow, donations, expenses: entries.length - donations };
}

/** Uraian satu baris mutasi untuk tabel/cuplikan. */
export function ledgerTitle(entry: PublicLedgerEntry): string {
  if (isInflow(entry)) return `Donasi dari ${entry.donor_name || "Hamba Allah"}`;
  return entry.donor_message || "Pengeluaran kas";
}

export function shortHash(hash: string | null | undefined, n = 10): string {
  if (!hash) return "-";
  return hash.length > n * 2 ? `${hash.slice(0, n)}…${hash.slice(-4)}` : hash;
}
