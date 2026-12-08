import { getMe, getMyMosque } from "@/lib/data";
import DashboardShell from "@/components/dashboard-shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [me, mosques] = await Promise.all([getMe(), getMyMosque()])
  // Akun takmir bisa belum punya masjid (mis. langkah daftar masjid gagal saat registrasi)
  const mosque = mosques[0]
  return <DashboardShell
    full_name={me.full_name}
    mosque_name={mosque?.mosque_name ?? "Belum ada masjid terdaftar"}
    mosque_city={mosque?.city ?? "-"}
  >{children}</DashboardShell>;
}
