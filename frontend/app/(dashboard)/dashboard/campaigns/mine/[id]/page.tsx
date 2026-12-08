import { notFound } from "next/navigation"
import { getMyCampaignById, getMyTransactionLedger } from "@/lib/data"
import DetailCampaignMineView from "./detail-campaign-mine"

interface PageProps {
    params: Promise<{id: string}>
}

export default async function DetailCampaignMinePage({params}: PageProps) {
    const { id } = await params;
    const [campaign, transactionLedger] = await Promise.all([
        getMyCampaignById(id),
        getMyTransactionLedger()
    ])
    if (!campaign) notFound();
    return <DetailCampaignMineView
        campaign={campaign}
        transactionLedger={transactionLedger}
    />
}
