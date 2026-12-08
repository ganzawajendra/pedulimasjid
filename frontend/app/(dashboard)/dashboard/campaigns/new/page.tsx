import { getMyCampaigns, getMyMosque } from "@/lib/data";
import NewCampaignView from "./new-campaign-view";

export default async function NewCampaignPage() {
  const [campaigns, mosques] = await Promise.all([getMyCampaigns(), getMyMosque()]);

  const activeCampaign = campaigns.find((c) => c.status === "active") ?? null;

  return (
    <NewCampaignView
      activeCampaign={activeCampaign}
      mosques={mosques.map((m) => ({ mosque_id: m.mosque_id, mosque_name: m.mosque_name }))}
    />
  );
}
