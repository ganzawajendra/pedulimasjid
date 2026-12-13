"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, X } from "lucide-react";
import Breadcrumb from "@/components/breadcrumb";
import RedFlagBanner from "@/components/red-flag-banner";
import CampaignGallery from "@/components/campaign-gallery";
import KasBoard from "@/components/kas-board";
import type { Campaign, PublicLedgerEntry } from "@/lib/data";
import {
  damagePhotos,
  formatDateTimeWIB,
  formatPercent,
  formatRupiah,
  isInflow,
  ledgerSummary,
  ledgerTitle,
} from "@/lib/campaign-ui";
import { jakarta } from "@/lib/fonts";

const DAY_MS = 24 * 60 * 60 * 1000;

export default function CampaignDetailView({
  campaign,
  ledger,
  donatedLedgerId,
}: {
  campaign: Campaign;
  ledger: PublicLedgerEntry[];
  /** Blok donasi yang baru dibuat donatur ini (dari ?donasi=), untuk notifikasi berhasil. */
  donatedLedgerId: number | null;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [now] = useState(() => Date.now());

  const id = campaign.proposal_id;
  const { inflow, outflow, donations } = ledgerSummary(ledger);
  // Ledger dari backend urut terlama -> terbaru.
  const recent = ledger.slice(-5).reverse();
  const integrity = campaign.ledger_integrity;
  const percentage =
    campaign.target_amount > 0 ? Math.min(100, Math.round((campaign.collected_amount / campaign.target_amount) * 100)) : 0;
  const daysLeft = campaign.end_date ? Math.max(0, Math.ceil((new Date(campaign.end_date).getTime() - now) / DAY_MS)) : 0;
  const fmtDate = (value: string | number) =>
    new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(value));
  const mosque = campaign.mosque;
  // Takmir bisa mengakhiri lebih awal, jadi status (bukan tanggal) yang menentukan donasi masih dibuka.
  const ended = campaign.status !== "active";
  // Notifikasi hanya muncul bila blok itu memang donasi di buku kas kampanye ini.
  const donated = ledger.find((tx) => tx.ledger_id === donatedLedgerId && isInflow(tx));
  const closeNotice = () => router.replace(`/campaigns/${id}`, { scroll: false });

  const share = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/campaigns/${id}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className={`${jakarta.className} min-h-screen`}>
      <section className="bg-kertas px-4 sm:px-6 pt-28 pb-10 sm:pt-32">
        <div className="mx-auto max-w-6xl">
          <Breadcrumb items={[{ href: "/", label: "Beranda" }, { href: "/campaigns", label: "Kampanye" }]} current={campaign.title} />
          {donated && (
            <div role="status" className="mt-6 flex max-w-3xl items-start gap-3 rounded-md border border-hijau/40 bg-white p-4 sm:p-5">
              <CircleCheck className="mt-0.5 h-6 w-6 shrink-0 text-hijau" />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold text-neutral-900">Donasi {formatRupiah(donated.amount)} berhasil. Terima kasih.</p>
                <p className="mt-1 text-neutral-700">
                  Tercatat atas nama {donated.donor_name ?? "Hamba Allah"} sebagai blok #
                  {String(donated.ledger_id).padStart(3, "0")} di buku kas kampanye ini.{" "}
                  <Link href={`/audit/${id}`} className="font-semibold text-hijau underline underline-offset-4">
                    Lihat di buku kas
                  </Link>
                </p>
              </div>
              <button type="button" onClick={closeNotice} aria-label="Tutup notifikasi" className="rounded p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
                <X className="h-5 w-5" />
              </button>
            </div>
          )}
          <h1 className="mt-4 max-w-3xl text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight text-neutral-900">
            {campaign.title}
          </h1>
          <p className="mt-3 text-lg text-neutral-700">
            {[mosque?.mosque_name, mosque?.city].filter(Boolean).join(", ")}
            {campaign.created_at && <span className="text-neutral-500">. Diajukan {fmtDate(campaign.created_at)}</span>}
          </p>
          {integrity?.is_valid === false && (
            <div className="mt-6 max-w-3xl">
              <RedFlagBanner integrity={integrity} campaignId={id} />
            </div>
          )}
        </div>
      </section>

      <div className="px-4 sm:px-6 py-10 sm:py-14">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          <div className="min-w-0">
            <CampaignGallery photos={campaign.photos ?? []} />
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <section className="rounded-md border border-neutral-200 bg-white p-6">
              <p className="text-3xl font-extrabold tracking-tight text-neutral-900 tabular-nums">
                {formatRupiah(campaign.collected_amount)}
              </p>
              <p className="mt-1 text-neutral-600">terkumpul dari {formatRupiah(campaign.target_amount)}</p>
              <div
                role="progressbar"
                aria-valuenow={percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Dana terkumpul"
                className="mt-4 h-2.5 overflow-hidden rounded-full bg-neutral-200"
              >
                <div className="h-full bg-hijau" style={{ width: `${percentage}%` }} />
              </div>
              <p className="mt-3 text-sm text-neutral-600">
                {donations} donasi, {ended ? "penggalangan selesai" : daysLeft > 0 ? `${daysLeft} hari lagi` : "berakhir hari ini"}
              </p>
              {ended ? (
                <div className="mt-6 rounded bg-neutral-100 p-4">
                  <p className="font-semibold text-neutral-900">Donasi sudah ditutup</p>
                  <p className="mt-1 text-sm text-neutral-700">
                    Pencairan dananya tetap dicatat di{" "}
                    <Link href={`/audit/${id}`} className="font-semibold text-hijau underline underline-offset-4">
                      buku kas
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <Link
                  href={`/campaigns/${id}/donate`}
                  className="mt-6 block rounded bg-hijau px-4 py-3 text-center font-semibold text-white hover:bg-papan-tepi"
                >
                  Donasi sekarang
                </Link>
              )}
              <button
                type="button"
                onClick={share}
                className="mt-3 w-full rounded border border-neutral-300 px-4 py-3 font-semibold text-neutral-800 hover:bg-neutral-50"
              >
                {copied ? "Tautan disalin" : "Salin tautan kampanye"}
              </button>
            </section>

            <KasBoard
              title="Kas kampanye ini"
              date={fmtDate(now)}
              inflow={inflow}
              outflow={outflow}
              outflowLabel="Disalurkan untuk renovasi"
              balanceLabel="Saldo kampanye"
              status={
                integrity?.is_valid === false
                  ? { ok: false, text: `${integrity.broken_blocks} catatan kas tidak cocok setelah dihitung ulang.` }
                  : { ok: true, text: `Buku kas utuh: ${ledger.length} catatan cocok setelah dihitung ulang.` }
              }
            />

            {mosque?.takmir && (
              <section className="px-1">
                <h2 className="font-bold text-neutral-900">Pengurus</h2>
                <p className="mt-1 text-neutral-700">
                  {mosque.takmir.full_name}, takmir {mosque.mosque_name}
                </p>
                <p className="mt-1 text-sm text-neutral-600 break-words">
                  {[mosque.takmir.phone_number, mosque.takmir.email].filter(Boolean).join(", ")}
                </p>
              </section>
            )}
          </aside>

          <div className="min-w-0 space-y-12">

            <section>
              <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Tentang renovasi ini</h2>
              <div className="mt-4 max-w-prose space-y-3 text-lg leading-relaxed text-neutral-700">
                {campaign.description ? (
                  campaign.description
                    .split("\n")
                    .filter((line) => line.trim() !== "")
                    .map((line, i) => <p key={i}>{line}</p>)
                ) : (
                  <p>Takmir belum menulis deskripsi.</p>
                )}
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Hasil pemeriksaan foto</h2>
              <p className="mt-2 text-neutral-600">Diperiksa dua model AI saat takmir mengajukan kampanye.</p>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="border-t-2 border-hijau pt-3">
                  <dd className="text-3xl font-extrabold text-hijau tabular-nums">{formatPercent(campaign.p_masjid)}</dd>
                  <dt className="mt-1 text-neutral-700">yakin foto bangunan adalah masjid</dt>
                </div>
                <div className="border-t-2 border-hijau pt-3">
                  <dd className="text-3xl font-extrabold text-hijau tabular-nums">{formatPercent(campaign.p_rusak_mean)}</dd>
                  <dt className="mt-1 text-neutral-700">
                    rata-rata tingkat kerusakan dari {damagePhotos(campaign).length} foto close-up
                  </dt>
                </div>
              </dl>
            </section>

            <section className="rounded-md border border-neutral-200 bg-white">
              <h2 className="px-5 pt-5 pb-3 text-lg font-bold text-neutral-900">Mutasi terakhir</h2>
              {recent.length === 0 ? (
                <p className="px-5 pb-6 text-neutral-600">Belum ada donasi. Jadilah donatur pertama kampanye ini.</p>
              ) : (
                <ul className="divide-y divide-neutral-200">
                  {recent.map((tx) => {
                    const masuk = isInflow(tx);
                    return (
                      <li
                        key={tx.ledger_id}
                        className={`flex items-start justify-between gap-4 px-5 py-3.5 ${tx.ledger_id === donated?.ledger_id ? "bg-hijau/5" : ""}`}
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-neutral-900 truncate">{ledgerTitle(tx)}</p>
                          <p className="text-sm text-neutral-500">
                            Blok #{String(tx.ledger_id).padStart(3, "0")}, {formatDateTimeWIB(tx.timestamp)}
                            {tx.receipt_photo_url && (
                              <>
                                {", "}
                                <a href={tx.receipt_photo_url} target="_blank" rel="noopener noreferrer" className="text-hijau underline underline-offset-2">
                                  lihat nota
                                </a>
                              </>
                            )}
                          </p>
                        </div>
                        <p className={`shrink-0 font-semibold tabular-nums ${masuk ? "text-hijau" : "text-neutral-900"}`}>
                          {masuk ? "+" : "−"}
                          {formatRupiah(tx.amount)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="border-t border-neutral-200 px-5 py-3.5">
                <Link href={`/audit/${id}`} className="font-semibold text-hijau underline underline-offset-4">
                  Buka buku kas lengkap
                </Link>
              </div>
            </section>
          </div>

        </div>
      </div>
    </div>
  );
}
