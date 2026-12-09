import { redirect } from "next/navigation";
import { getMyMosque } from "@/lib/data";
import CreateMosqueForm from "./create-mosque-form";

export default async function CreateMosquePage() {
  // Satu takmir satu masjid: yang sudah punya diarahkan ke profil masjidnya
  const mosques = await getMyMosque();
  if (mosques.length > 0) redirect("/dashboard/mosques/me");
  return <CreateMosqueForm />;
}
