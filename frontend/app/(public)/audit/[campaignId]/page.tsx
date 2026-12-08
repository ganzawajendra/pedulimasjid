import { notFound } from "next/navigation";
import { getCampaignLedger, getCampaignsById } from "@/lib/data";
import AuditView from "./audit-view";

export default async function AuditCampaignPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  const [campaign, ledger] = await Promise.all([
    getCampaignsById(campaignId),
    getCampaignLedger(campaignId),
  ]);
  if (!campaign || ledger === null) notFound();
  return <AuditView campaign={campaign} ledger={ledger} />;
}
