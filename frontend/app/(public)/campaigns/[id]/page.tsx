import { notFound } from "next/navigation";
import CampaignDetailView from "./campaign-detail-view";
import { getCampaignLedger, getCampaignsById } from "@/lib/data";

export default async function CampaignDetailPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ donasi?: string }>;
}) {
    const resolvedParams = await params;
    const [campaign, ledger, { donasi }] = await Promise.all([
        getCampaignsById(resolvedParams.id),
        getCampaignLedger(resolvedParams.id),
        searchParams,
    ]);
    if (!campaign) return notFound()
    // ?donasi=<ledger_id> dikirim halaman donasi setelah donasi berhasil tercatat.
    return <CampaignDetailView campaign={campaign} ledger={ledger ?? []} donatedLedgerId={Number(donasi) || null} />
}
