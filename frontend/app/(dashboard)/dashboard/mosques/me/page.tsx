import MosqueMineView from "./mosque-mine";
import { getMe, getMyMosque, getAllMyCampaigns } from "@/lib/data";

export default async function MosqueMePage() {
  const [me, mosques, campaigns] = await Promise.all([getMe(), getMyMosque(), getAllMyCampaigns()]);
  return <MosqueMineView user={me} mosque={mosques[0] ?? null} campaigns={campaigns} />;
}
