import { getCampaignsById } from "@/lib/data";
import { notFound } from "next/navigation";
import DonateView from "./campaign-donate-view";

export default async function DonatePage({ params }: { params: Promise<{ id: string }> }) {
    const resolvedParams = await params;
    const campaign = await getCampaignsById(resolvedParams.id);
    if (!campaign) return notFound()
    return <DonateView params={resolvedParams} campaign={campaign}/>
}