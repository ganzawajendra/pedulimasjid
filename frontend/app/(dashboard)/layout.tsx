import { getMe, getMyMosque, getMyCampaigns } from "@/lib/data";
import DashboardShell from "@/components/dashboard-shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [me, mosques, campaigns] = await Promise.all([getMe(), getMyMosque(), getMyCampaigns()]);
  // Akun takmir bisa belum punya masjid (mis. langkah daftar masjid gagal saat registrasi)
  const mosque = mosques[0];
  // Menu "Buku kas" membuka buku kas kampanye berjalan, atau kampanye terakhir yang lolos.
  const ledgerCampaign =
    campaigns.find((c) => c.status === "active") ??
    [...campaigns].filter((c) => c.status !== "rejected").sort((a, b) => b.proposal_id - a.proposal_id)[0];
  return (
    <DashboardShell
      full_name={me.full_name}
      mosque_name={mosque?.mosque_name ?? "Belum ada masjid terdaftar"}
      mosque_city={mosque?.city ?? "-"}
      ledger_href={ledgerCampaign ? `/audit/${ledgerCampaign.proposal_id}` : "/audit"}
    >
      {children}
    </DashboardShell>
  );
}
