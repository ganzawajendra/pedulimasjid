"use server"
import { apiFetch, errorMessage } from "@/lib/api";

export async function endCampaignAction(proposal_id: number){
    try {
        const res = await apiFetch(`/campaigns/${proposal_id}/end`, {
            method: "PATCH"
        })
        return {success: true, data: res}
    } catch (error) {
        return {success: false, error: errorMessage(error)}
    }
}
