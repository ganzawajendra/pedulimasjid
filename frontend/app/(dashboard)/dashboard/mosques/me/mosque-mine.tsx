import Link from "next/link";
import Breadcrumb from "@/components/breadcrumb";
import type { Campaign, CampaignStatus, Me, Mosque } from "@/lib/data";
import { formatRupiah } from "@/lib/campaign-ui";
import { jakarta } from "@/lib/fonts";

const STATUS_TEXT: Record<CampaignStatus, { label: string; className: string }> = {
  active: { label: "Berjalan", className: "text-hijau" },
  funded: { label: "Selesai", className: "text-neutral-700" },
  rejected: { label: "Ditolak", className: "text-red-700" },
  pending: { label: "Menunggu pemeriksaan", className: "text-amber-800" },
};

const fmtDate = (value: string) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(value));

export default function MosqueMineView({ user, mosque, campaigns }: { user: Me; mosque: Mosque | null; campaigns: Campaign[] }) {
  const crumbs = <Breadcrumb items={[{ href: "/dashboard", label: "Dashboard" }]} current="Masjid & kampanye" />;

  if (!mosque) {
    return (
      <div className={`${jakarta.className} mx-auto max-w-3xl space-y-4`}>
        {crumbs}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">Belum ada masjid terdaftar</h1>
        <p className="text-neutral-700">Daftarkan masjid terlebih dahulu sebelum mengajukan renovasi.</p>
        <Link
          href="/dashboard/mosques/create"
          className="inline-block rounded bg-hijau px-5 py-3 font-semibold text-white hover:bg-papan-tepi"
        >
          Daftarkan masjid
        </Link>
      </div>
    );
  }

  const sorted = [...campaigns].sort((a, b) => b.proposal_id - a.proposal_id);
  const details = [
    { label: "Alamat", value: mosque.address },
    { label: "Kota", value: mosque.city },
    { label: "Nomor rekening", value: mosque.bank_account_number },
    { label: "Terdaftar sejak", value: mosque.created_at ? fmtDate(mosque.created_at) : "-" },
  ];
  const contacts = [
    { label: "Nama", value: user.full_name },
    { label: "Email", value: user.email },
    { label: "Nomor HP", value: user.phone_number || "-" },
  ];

  return (
    <div className={`${jakarta.className} mx-auto max-w-6xl space-y-8`}>
      <header className="space-y-3">
        {crumbs}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">{mosque.mosque_name}</h1>
        <p className="text-neutral-700">Data masjid dan semua kampanye yang pernah diajukan, termasuk yang ditolak.</p>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_0.8fr]">
        <section className="rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
          <h2 className="text-lg font-bold text-neutral-900">Data masjid</h2>
          <DetailList rows={details} />
        </section>

        <section className="rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
          <h2 className="text-lg font-bold text-neutral-900">Pengurus</h2>
          <DetailList rows={contacts} />
          <p className="mt-4 text-sm text-neutral-600">Kontak ini tampil di halaman kampanye agar donatur bisa menghubungi Anda.</p>
        </section>
      </div>

      <section className="rounded-md border border-neutral-200 bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 pt-5 pb-3 sm:px-6">
          <h2 className="text-lg font-bold text-neutral-900">Riwayat kampanye</h2>
          <span className="text-sm text-neutral-600">{campaigns.length} kampanye</span>
        </div>
        {sorted.length === 0 ? (
          <div className="px-5 pb-6 sm:px-6">
            <p className="text-neutral-600">Belum ada kampanye yang diajukan.</p>
            <Link href="/dashboard/campaigns/new" className="mt-3 inline-block font-semibold text-hijau underline underline-offset-4">
              Ajukan renovasi
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-200 border-t border-neutral-200">
            {sorted.map((c) => {
              const status = STATUS_TEXT[c.status];
              const pct = c.target_amount > 0 ? Math.min(100, Math.round((c.collected_amount / c.target_amount) * 100)) : 0;
              return (
                <li key={c.proposal_id}>
                  <Link
                    href={`/dashboard/campaigns/mine/${c.proposal_id}`}
                    className="grid gap-x-6 gap-y-1 px-5 py-4 hover:bg-neutral-50 sm:grid-cols-[1fr_auto] sm:px-6"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-neutral-900">{c.title}</span>
                      <span className="block text-sm text-neutral-600">
                        <span className={`font-semibold ${status.className}`}>{status.label}</span>
                        {c.created_at && `, diajukan ${fmtDate(c.created_at)}`}
                      </span>
                    </span>
                    <span className="text-sm tabular-nums text-neutral-700 sm:text-right">
                      {c.status === "rejected" ? (
                        "Tidak tayang"
                      ) : (
                        <>
                          <span className="font-semibold text-neutral-900">{formatRupiah(c.collected_amount)}</span> dari{" "}
                          {formatRupiah(c.target_amount)} ({pct}%)
                        </>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function DetailList({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="mt-5 space-y-4">
      {rows.map((r) => (
        <div key={r.label}>
          <dt className="text-sm text-neutral-600">{r.label}</dt>
          <dd className="mt-0.5 break-words font-medium text-neutral-900">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
