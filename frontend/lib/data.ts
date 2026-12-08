import "server-only"
import {cache} from "react"
import { ApiError, apiFetch } from "./api"

export type Me = {
  user_id: number;
  full_name: string;
  email: string;
  role: string;
  phone_number: string;
};

export interface MosqueSimple {
  mosque_id: number;
  mosque_name: string;
  city: string;
  address: string;
}

export interface Mosque extends MosqueSimple {
  bank_account_number: string;
  created_at: string;
  takmir?: Me;
}

export type CampaignStatus = "pending" | "active" | "rejected" | "funded";

export type CampaignPhoto = {
  photo_id: number;
  /** context = foto bangunan masjid (Model A), damage = close-up kerusakan (Model B) */
  kind: "context" | "damage";
  /** Path relatif backend, mis. /uploads/campaign_photos/xxx.jpg. Pakai photoUrl(). */
  url: string;
  /** P(Rusak) dari Model B; null untuk foto konteks atau bila Model B tidak dijalankan */
  p_rusak: number | null;
};

export type Campaign = {
  proposal_id: number;
  mosque_id: number;
  title: string;
  description: string;
  target_amount: number;
  collected_amount: number;
  end_date: string;
  status: CampaignStatus;
  created_at: string;
  mosque?: Mosque | null;
  // Hasil ML
  p_masjid: number | null;
  p_rusak_mean: number | null;
  rejected_by: "model_a" | "model_b" | null;
  rejection_reason: string | null;
  photos: CampaignPhoto[];
};

export type TransactionLedger = {
  ledger_id: number;
  transaction_type: string;
  amount: number;
  description: string;
  receipt_photo_url: string;
  receipt_hash: string;
  previous_hash: string;
  current_hash: string;
  timestamp: string;
};

export const getMe = cache(() => apiFetch<Me>("/auth/me"))

export const getMyMosque = cache(async (): Promise<Mosque[]> => {
  try {
    const res = await apiFetch<Mosque[]>("/mosques/me");
    return Array.isArray(res) ? res : [];
  } catch (err) {
    console.warn("[getMyMosque] Tidak ada masjid / error:", err);
    return [];
  }
})

export const getMyCampaigns = cache(async (): Promise<Campaign[]> => {
  try {
    const res = await apiFetch<Campaign[]>("/campaigns/mine");
    return Array.isArray(res) ? res : [];
  } catch (err) {
    console.warn("[getMyCampaigns] Tidak ada campaign / error:", err);
    return [];
  }
})

export const getAllMyCampaigns = cache(async (): Promise<Campaign[]> => {
  try {
    const res = await apiFetch<Campaign[]>("/campaigns/mine/all");
    return Array.isArray(res) ? res : [];
  } catch (err) {
    console.warn("[getAllMyCampaigns] Tidak ada campaign / error:", err);
    return [];
  }
})

/** Kampanye milik takmir apa pun statusnya (termasuk ditolak). null bila tidak ada / bukan miliknya. */
export const getMyCampaignById = cache(async (id: string): Promise<Campaign | null> => {
  try {
    return await apiFetch<Campaign>(`/campaigns/mine/${encodeURIComponent(id)}`);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) return null;
    throw err;
  }
})

export const getMyTransactionLedger = cache(async (): Promise<TransactionLedger[]> => {
  try {
    const res = await apiFetch<TransactionLedger[]>("/transactions/ledger");
    return Array.isArray(res) ? res : [];
  } catch (err) {
    console.warn("[getMyTransactionLedger] Tidak ada transaksi / error:", err);
    return [];
  }
})

export async function getCampaignsById(id: string): Promise<Campaign | null> {
  try {
    const res = await apiFetch<Campaign>(`/campaigns/${id}`);
    
    return res || null;
  } catch (err) {
    console.warn("[getCampaignsById] Tidak ada campaign / error:", err);
    return null;
  }
}