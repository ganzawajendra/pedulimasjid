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

/** Ringkasan integritas rantai mutasi kas satu kampanye. is_valid false = red flag. */
export type LedgerIntegrity = {
  is_valid: boolean;
  total_blocks: number;
  broken_blocks: number;
  first_broken_block: number | null;
  checked_at: string;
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
  /** Hanya kampanye active / funded; null untuk status lain. */
  ledger_integrity?: LedgerIntegrity | null;
  mosque?: Mosque | null;
  // Hasil ML
  p_masjid: number | null;
  p_rusak_mean: number | null;
  rejected_by: "model_a" | "model_b" | null;
  rejection_reason: string | null;
  photos: CampaignPhoto[];
};


/** Mutasi kas publik satu kampanye (GET /campaigns/{id}/ledger). Tanpa kontak donatur. */
export type PublicLedgerEntry = {
  ledger_id: number;
  proposal_id: number;
  transaction_type: "DONATION" | "EXPENSE" | string;
  amount: number;
  donor_name: string | null;
  donor_message: string | null;
  payment_method: string | null;
  receipt_photo_url: string | null;
  receipt_hash: string | null;
  previous_hash: string;
  current_hash: string;
  /** Waktu UTC tanpa zona dari backend; pakai parseApiDate(). */
  timestamp: string;
  /** null = blok lama (hash tidak dapat dihitung ulang); 2/3 = lihat blockPayload() */
  hash_version: number | null;
};

export type BlockVerificationStatus =
  | "VALID"
  | "LEGACY"
  | "HASH_MISMATCH"
  | "PREV_LINK_BROKEN"
  | "NEXT_LINK_BROKEN"
  | "RECEIPT_MISMATCH"
  | "RECEIPT_MISSING";

export type BlockVerification = {
  ledger_id: number;
  status: BlockVerificationStatus;
  reason: string;
  hash_version: number | null;
  payload: string | null;
  stored_hash: string;
  recomputed_hash: string | null;
  previous_block_id: number | null;
  expected_previous_hash: string | null;
  next_block_id: number | null;
  next_block_previous_hash: string | null;
};

export type LedgerVerification = {
  campaign_id: number;
  is_valid: boolean;
  total_blocks: number;
  verified_blocks: number;
  legacy_blocks: number;
  checked_at: string;
  message: string;
  blocks: BlockVerification[];
};

/** Mutasi kas kampanye milik takmir (GET /transactions/ledger), termasuk kontak donatur. */
export type TransactionLedger = PublicLedgerEntry & {
  user_id: number | null;
  donor_contact: string | null;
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

/** Mutasi kas publik kampanye. null bila kampanye tidak publik / tidak ada. */
export const getCampaignLedger = cache(async (id: string): Promise<PublicLedgerEntry[] | null> => {
  try {
    const res = await apiFetch<PublicLedgerEntry[]>(`/campaigns/${encodeURIComponent(id)}/ledger`);
    return Array.isArray(res) ? res : [];
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
})

/** Verifikasi rantai hash kampanye publik. null bila kampanye tidak publik / backend tak terjangkau. */
export const getLedgerVerification = cache(async (id: string): Promise<LedgerVerification | null> => {
  try {
    return await apiFetch<LedgerVerification>(`/campaigns/${encodeURIComponent(id)}/ledger/verify`, { auth: false });
  } catch (err) {
    console.warn("[getLedgerVerification] gagal:", err);
    return null;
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