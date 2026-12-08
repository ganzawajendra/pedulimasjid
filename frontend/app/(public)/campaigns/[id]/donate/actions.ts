"use server";
import { revalidatePath } from "next/cache";
import { apiFetch, errorMessage } from "@/lib/api";

export type DonateInput = {
  proposal_id: number;
  amount: number;
  donor_name: string;
  is_anonymous: boolean;
  donor_contact?: string | null;
  donor_message?: string | null;
  payment_method: string;
};

export type DonationReceipt = { ledger_id: number; current_hash: string; previous_hash: string };

export type DonateResult =
  | { ok: true; data: DonationReceipt }
  | { ok: false; error: string };

export async function createDonationAction(
  data: DonateInput
): Promise<DonateResult> {
  try {
    const res = await apiFetch<DonationReceipt>("/transaction/donate", {
      method: "POST",
      json: data,
      auth: false,
    });
    revalidatePath(`/campaigns/${data.proposal_id}`);
    return { ok: true, data: res };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Gagal memproses donasi") };
  }
}
