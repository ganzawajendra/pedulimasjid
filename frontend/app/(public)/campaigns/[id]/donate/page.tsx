import { getCampaignsById } from "@/lib/data";
import { notFound, redirect } from "next/navigation";
import DonateView from "./campaign-donate-view";

export default async function DonatePage({ params }: { params: Promise<{ id: string }> }) {
    const resolvedParams = await params;
    const campaign = await getCampaignsById(resolvedParams.id);
    if (!campaign) return notFound()
    // Donasi hanya untuk kampanye yang masih menggalang; yang selesai kembali ke halaman detail.
    if (campaign.status !== "active") redirect(`/campaigns/${campaign.proposal_id}`)
    return <DonateView campaign={campaign}/>
}
