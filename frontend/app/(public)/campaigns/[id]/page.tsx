import { notFound } from "next/navigation";
import CampaignDetailView from "./campaign-detail-view";
import { getCampaignLedger, getCampaignsById } from "@/lib/data";

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const resolvedParams = await params;
    const [campaign, ledger] = await Promise.all([
        getCampaignsById(resolvedParams.id),
        getCampaignLedger(resolvedParams.id),
    ]);
    if (!campaign) return notFound()
    return <CampaignDetailView params={resolvedParams} campaign={campaign} ledger={ledger ?? []} />
}
