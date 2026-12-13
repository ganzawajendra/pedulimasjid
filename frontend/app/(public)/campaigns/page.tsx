import { getPublicCampaigns } from "./actions";
import CampaignView from "./campaign-view";

export default async function CampaignPage() {
  const campaigns = await getPublicCampaigns();

  return <CampaignView campaigns={campaigns} />;
}