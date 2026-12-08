"use server"
import { revalidatePath } from "next/cache"
import { unstable_rethrow } from "next/navigation"
import { apiFetch, ApiError } from "@/lib/api"
import type { TransactionLedger } from "@/lib/data"

export type WithdrawResult =
    | { ok: true; entry: TransactionLedger }
    | { ok: false; code: string; message: string }

/** Meneruskan form multipart (description, amount, receipt) ke POST /campaigns/{id}/expenses. */
export async function createWithdrawalAction(campaignId: number, formData: FormData): Promise<WithdrawResult> {
    try {
        const entry = await apiFetch<TransactionLedger>(`/campaigns/${campaignId}/expenses`, {
            method: "POST",
            form: formData,
        })
        revalidatePath("/dashboard", "layout")
        revalidatePath(`/audit/${campaignId}`)
        revalidatePath(`/campaigns/${campaignId}`)
        return { ok: true, entry }
    } catch (error) {
        unstable_rethrow(error) // redirect saat token kedaluwarsa, dsb.
        if (error instanceof ApiError) return { ok: false, code: error.code, message: error.message }
        console.error("[createWithdrawalAction]", error)
        return {
            ok: false,
            code: "NETWORK_ERROR",
            message: "Server tidak dapat dihubungi. Pastikan backend berjalan, lalu coba lagi.",
        }
    }
}
