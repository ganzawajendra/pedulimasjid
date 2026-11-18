"use server";
import { revalidatePath } from "next/cache";
import { apiFetch } from "@/lib/api";

export type DonateInput = {
  proposal_id: number;
  amount: number;
  donor_name: string;
  is_anonymous: boolean;
  donor_contact?: string | null;
  donor_message?: string | null;
  payment_method: string;
};

export type DonateResult =
  | { ok: true; data: any }
  | { ok: false; error: string };

export async function createDonationAction(
  data: DonateInput
): Promise<DonateResult> {
  try {
    const res = await apiFetch<any>("/transaction/donate", {
      method: "POST",
      json: data,
      auth: false,
    });
    revalidatePath(`/campaigns/${data.proposal_id}`);
    return { ok: true, data: res };
  } catch (error: any) {
    const msg = error?.detail
      ? typeof error.detail === "string"
        ? error.detail
        : error.message
      : error?.message || "Gagal memproses donasi";
    return { ok: false, error: msg };
  }
}
