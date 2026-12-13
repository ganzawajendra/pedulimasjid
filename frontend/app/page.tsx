import Link from "next/link";
import CampaignCard from "@/components/campaign-card";
import KasBoard from "@/components/kas-board";
import TakmirRegistrationForm from "@/components/takmir-registration-form";
import { HOW_IT_WORKS } from "@/constants/how-it-works";
import { getActiveCampaign } from "@/app/(public)/campaigns/actions";
import { getCampaignLedger } from "@/lib/data";
import { coverPhoto, formatPercent, ledgerSummary } from "@/lib/campaign-ui";
import { jakarta } from "@/lib/fonts";

export default async function HomePage() {
  const campaigns = await getActiveCampaign();
  const ledgers = await Promise.all(campaigns.map((c) => getCampaignLedger(String(c.proposal_id))));
  const { inflow, outflow } = ledgerSummary(ledgers.flatMap((l) => l ?? []));
  const intact = campaigns.filter((c) => c.ledger_integrity?.is_valid !== false).length;
  const today = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date());

  return (
    <div className={jakarta.className}>
      {/* Hero: ajakan + papan kas seluruh kampanye aktif */}
      <section className="bg-kertas pt-28 pb-16 sm:pt-36 sm:pb-24 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div>
            <h1 className="text-4xl sm:text-5xl font-extrabold leading-[1.1] tracking-tight text-neutral-900 max-w-xl">
              Renovasi masjid yang bisa dicek siapa saja.
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-neutral-700 max-w-lg">
              Foto kerusakan diperiksa AI sebelum kampanye dibuka. Setiap donasi dan nota belanja masuk ke buku kas
              yang tidak bisa diubah diam-diam.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                href="/campaigns"
                className="rounded bg-hijau px-6 py-3 font-semibold text-white hover:bg-papan-tepi focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hijau"
              >
                Lihat kampanye
              </Link>
              <a href="#daftar-takmir" className="font-semibold text-hijau underline underline-offset-4 hover:text-papan-tepi">
                Daftarkan masjid
              </a>
            </div>
          </div>

          <KasBoard
            title="Laporan kas PeduliMasjid"
            date={today}
            inflow={inflow}
            outflow={outflow}
            outflowLabel="Disalurkan untuk renovasi"
            balanceLabel="Saldo kampanye"
            status={
              campaigns.length === 0
                ? { ok: true, text: "Belum ada kampanye yang berjalan." }
                : intact === campaigns.length
                  ? { ok: true, text: `Buku kas ${campaigns.length} kampanye aktif utuh, tidak ada catatan yang diubah.` }
                  : {
                      ok: false,
                      text: `${campaigns.length - intact} dari ${campaigns.length} kampanye aktif memiliki catatan kas yang diubah.`,
                    }
            }
          >
            <Link href="/audit" className="mt-5 inline-block text-sm font-semibold text-kapur underline underline-offset-4">
              Periksa buku kas
            </Link>
          </KasBoard>
        </div>
      </section>

      {/* Kampanye aktif (data asli) */}
      <section className="px-4 sm:px-6 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">Kampanye yang sedang berjalan</h2>
            <Link href="/campaigns" className="font-semibold text-hijau underline underline-offset-4">
              Semua kampanye
            </Link>
          </div>
          {campaigns.length === 0 ? (
            <p className="mt-8 text-neutral-600">
              Belum ada kampanye yang berjalan. Takmir dapat mengajukan renovasi setelah mendaftarkan masjid.
            </p>
          ) : (
            <div className="mt-8 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {campaigns.slice(0, 3).map((c) => (
                <CampaignCard
                  key={c.proposal_id}
                  id={c.proposal_id}
                  title={c.title}
                  location={c.mosque?.city || "Lokasi tidak tersedia"}
                  badgeText={c.p_rusak_mean != null ? `Terverifikasi AI: rusak ${formatPercent(c.p_rusak_mean, 0)}` : "Terverifikasi"}
                  collectedAmount={c.collected_amount}
                  targetAmount={c.target_amount}
                  imageSrc={coverPhoto(c)}
                  redFlag={c.ledger_integrity?.is_valid === false}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Cara kerja: urutan nyata, jadi bernomor */}
      <section id="how-it-works" className="border-t border-neutral-200 px-4 sm:px-6 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">Cara kerja</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <li key={item.number} className="border-t-2 border-hijau pt-5">
                <span className="text-3xl font-extrabold text-hijau">{item.number}</span>
                <h3 className="mt-3 text-lg font-bold text-neutral-900">{item.title}</h3>
                <p className="mt-2 leading-relaxed text-neutral-700">{item.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pendaftaran takmir */}
      <section id="daftar-takmir" className="bg-kertas px-4 sm:px-6 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">Daftarkan masjid Anda</h2>
          <p className="mt-3 leading-relaxed text-neutral-700">
            Buat akun takmir dan data masjid, lalu ajukan renovasi dengan foto kerusakan.
          </p>
          <div className="mt-8">
            <TakmirRegistrationForm />
          </div>
          <p className="mt-6 text-neutral-700">
            Sudah punya akun?{" "}
            <Link href="/login" className="font-semibold text-hijau underline underline-offset-4">
              Masuk sebagai takmir
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
