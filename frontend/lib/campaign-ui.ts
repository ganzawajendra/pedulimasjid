// Helper tampilan kampanye yang aman dipakai di client component
// (lib/data.ts bersifat server-only, jadi helper tidak diletakkan di sana).
import type { Campaign, CampaignPhoto, CampaignStatus } from "./data";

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
