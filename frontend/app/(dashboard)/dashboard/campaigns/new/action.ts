"use server"
import { revalidatePath } from "next/cache"
import { unstable_rethrow } from "next/navigation"
import { apiFetch, ApiError, type FieldError } from "@/lib/api"
import type { Campaign } from "@/lib/data"

export type CreateCampaignResult =
    | { ok: true; campaign: Campaign }
    | { ok: false; code: string; message: string; fields: FieldError[] }

/**
 * Meneruskan form multipart ke backend:
 * title, description, target_amount, end_date, mosque_id,
 * context_photo (1 file), damage_photos (3-5 file).
 * Kampanye yang ditolak model tetap sukses (ok: true) dengan status "rejected".
 */
export async function createCampaignAction(formData: FormData): Promise<CreateCampaignResult> {
    try {
        const campaign = await apiFetch<Campaign>("/campaigns", { method: "POST", form: formData })
        revalidatePath("/dashboard", "layout")
        return { ok: true, campaign }
    } catch (error) {
        unstable_rethrow(error) // redirect saat token kedaluwarsa, dsb.
        if (error instanceof ApiError) {
            return { ok: false, code: error.code, message: error.message, fields: error.fields }
        }
        console.error("[createCampaignAction]", error)
        return {
            ok: false,
            code: "NETWORK_ERROR",
            message: "Server tidak dapat dihubungi. Pastikan backend berjalan, lalu coba lagi.",
            fields: [],
        }
    }
}
