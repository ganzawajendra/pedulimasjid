"use server";
import { apiFetch, errorMessage } from "@/lib/api";
import type { LedgerVerification } from "@/lib/data";

export type VerifyLedgerResult =
  | { ok: true; data: LedgerVerification }
  | { ok: false; error: string };

/** Backend menghitung ulang hash tiap blok kampanye dan memeriksa tautan rantainya. */
export async function verifyLedgerAction(campaignId: number): Promise<VerifyLedgerResult> {
  try {
    const data = await apiFetch<LedgerVerification>(`/campaigns/${campaignId}/ledger/verify`, {
      auth: false,
    });
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Gagal menjalankan verifikasi rantai") };
  }
}
