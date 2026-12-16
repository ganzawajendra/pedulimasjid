"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Breadcrumb from "@/components/breadcrumb";
import CampaignGallery from "@/components/campaign-gallery";
import KasBoard from "@/components/kas-board";
import RedFlagBanner from "@/components/red-flag-banner";
import type { Campaign, TransactionLedger } from "@/lib/data";
import {
  REJECTED_BY_LABEL,
  damagePhotos,
  formatDateTimeWIB,
  formatPercent,
  formatRupiah,
  isInflow,
  ledgerSummary,
  ledgerTitle,
} from "@/lib/campaign-ui";
import { jakarta } from "@/lib/fonts";
import { endCampaignAction } from "./actions";

const DAY_MS = 24 * 60 * 60 * 1000;

const primaryClass = "block rounded bg-hijau px-4 py-3 text-center font-semibold text-white hover:bg-papan-tepi";
const secondaryClass =
  "block w-full rounded border border-neutral-300 bg-white px-4 py-3 text-center font-semibold text-neutral-800 hover:bg-neutral-50";

export default function DetailCampaignMineView({
  campaign,
  transactionLedger = [],
}: {
  campaign: Campaign;
  transactionLedger?: TransactionLedger[];
}) {
  const router = useRouter();
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  const id = campaign.proposal_id;
  // /transactions/ledger berisi transaksi semua kampanye takmir; ambil milik kampanye ini saja
  const entries = transactionLedger.filter((tx) => tx.proposal_id === id);
  const { inflow, outflow, donations } = ledgerSummary(entries);
  const recent = [...entries].sort((a, b) => b.ledger_id - a.ledger_id).slice(0, 5);

  const rejected = campaign.status === "rejected";
  const running = campaign.status === "active";
  const canWithdraw = running || campaign.status === "funded";
  const integrity = campaign.ledger_integrity;
  const damage = damagePhotos(campaign);

  const percentage =
    campaign.target_amount > 0 ? Math.min(100, Math.round((campaign.collected_amount / campaign.target_amount) * 100)) : 0;
  const daysLeft = campaign.end_date ? Math.max(0, Math.ceil((new Date(campaign.end_date).getTime() - now) / DAY_MS)) : 0;
  const fmtDate = (value: string | number) =>
    new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(value));

  const statusText = rejected
    ? "Ditolak saat pemeriksaan foto"
    : running
    ? `Berjalan, berakhir ${fmtDate(campaign.end_date)}`
    : "Penggalangan selesai";

  const handleEnd = async () => {
    if (!window.confirm("Akhiri penggalangan sekarang? Donasi baru akan ditutup, tetapi kas yang ada tetap bisa dicairkan.")) return;
    setEnding(true);
    setEndError(null);
    const result = await endCampaignAction(id);
    setEnding(false);
    if (result.success) router.refresh();
    else setEndError(`Gagal mengakhiri penggalangan: ${result.error}`);
  };

  return (
    <div className={`${jakarta.className} mx-auto max-w-6xl space-y-8`}>
      <header className="space-y-3">
        <Breadcrumb items={[{ href: "/dashboard", label: "Dashboard" }]} current={campaign.title} />
        <h1 className="max-w-3xl text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">{campaign.title}</h1>
        <p className="text-neutral-700">
          {statusText}
          {campaign.created_at && <span className="text-neutral-500">. Diajukan {fmtDate(campaign.created_at)}</span>}
        </p>
        {integrity?.is_valid === false && (
          <div className="max-w-3xl">
            <RedFlagBanner integrity={integrity} campaignId={id} />
          </div>
        )}
      </header>

      {rejected && (
        <section role="status" className="max-w-3xl rounded-md border border-red-300 bg-red-50 p-5 text-red-900">
          <h2 className="font-bold">
            Ditolak oleh {campaign.rejected_by ? REJECTED_BY_LABEL[campaign.rejected_by] : "pemeriksaan foto"}
          </h2>
          {campaign.rejection_reason && <p className="mt-1">{campaign.rejection_reason}</p>}
          <p className="mt-3 text-sm text-red-800">
            Kampanye ini tidak tampil di halaman publik.{" "}
            <Link href="/dashboard/campaigns/new" className="font-semibold underline underline-offset-4">
              Ajukan ulang dengan foto baru
            </Link>
          </p>
        </section>
      )}

      <div className={`grid gap-10 lg:items-start ${rejected ? "max-w-3xl" : "lg:grid-cols-[1.6fr_1fr]"}`}>
        <div className="min-w-0 space-y-12">
          <CampaignGallery photos={campaign.photos ?? []} />

          <section>
            <h2 className="text-xl font-bold tracking-tight text-neutral-900">Deskripsi</h2>
            <div className="mt-3 max-w-prose space-y-3 leading-relaxed text-neutral-700">
              {campaign.description ? (
                campaign.description
                  .split("\n")
                  .filter((line) => line.trim() !== "")
                  .map((line, i) => <p key={i}>{line}</p>)
              ) : (
                <p>Belum ada deskripsi.</p>
              )}
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold tracking-tight text-neutral-900">Hasil pemeriksaan foto</h2>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="border-t-2 border-hijau pt-3">
                <dd className="text-3xl font-extrabold text-hijau tabular-nums">{formatPercent(campaign.p_masjid)}</dd>
                <dt className="mt-1 text-neutral-700">yakin foto bangunan adalah masjid (Model A)</dt>
              </div>
              <div className="border-t-2 border-hijau pt-3">
                <dd className="text-3xl font-extrabold text-hijau tabular-nums">
                  {campaign.p_rusak_mean != null ? formatPercent(campaign.p_rusak_mean) : "Tidak dijalankan"}
                </dd>
                <dt className="mt-1 text-neutral-700">rata-rata kerusakan dari {damage.length} foto close-up (Model B)</dt>
              </div>
            </dl>
            {damage.some((p) => p.p_rusak != null) && (
              <ul className="mt-5 max-w-sm space-y-2 tabular-nums">
                {damage.map((p, i) => (
                  <li key={p.photo_id} className="flex items-baseline gap-3 text-neutral-700">
                    <span>Foto kerusakan {i + 1}</span>
                    <span aria-hidden className="flex-1 translate-y-[-4px] border-b border-dotted border-neutral-300" />
                    <span className="font-semibold text-neutral-900">{formatPercent(p.p_rusak)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {!rejected && (
            <section className="rounded-md border border-neutral-200 bg-white">
              <h2 className="px-5 pt-5 pb-3 text-lg font-bold text-neutral-900">Mutasi terakhir</h2>
              {recent.length === 0 ? (
                <p className="px-5 pb-6 text-neutral-600">Belum ada donasi atau pencairan pada kampanye ini.</p>
              ) : (
                <ul className="divide-y divide-neutral-200">
                  {recent.map((tx) => {
                    const masuk = isInflow(tx);
                    return (
                      <li key={tx.ledger_id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-neutral-900">{ledgerTitle(tx)}</p>
                          <p className="text-sm text-neutral-500">
                            Blok #{String(tx.ledger_id).padStart(3, "0")}, {formatDateTimeWIB(tx.timestamp)}
                            {tx.receipt_photo_url && (
                              <>
                                {", "}
                                <a
                                  href={tx.receipt_photo_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-hijau underline underline-offset-2"
                                >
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
          )}
        </div>

        {!rejected && (
          <aside className="space-y-6 lg:sticky lg:top-24">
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
                {donations} donasi
                {running && `, ${daysLeft > 0 ? `${daysLeft} hari lagi` : "berakhir hari ini"}`}
              </p>

              <div className="mt-6 space-y-3">
                  {canWithdraw && (
                    <Link href={`/dashboard/expenses/new?campaign=${id}`} className={primaryClass}>
                      Catat pencairan
                    </Link>
                  )}
                  <Link href={`/campaigns/${id}`} className={secondaryClass}>
                    Lihat halaman publik
                  </Link>
                </div>

              {running && (
                <div className="mt-6 border-t border-neutral-200 pt-5">
                  <button
                    type="button"
                    onClick={handleEnd}
                    disabled={ending}
                    aria-busy={ending}
                    className="w-full rounded border border-red-300 px-4 py-3 font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {ending ? "Mengakhiri penggalangan" : "Akhiri penggalangan"}
                  </button>
                  <p className="mt-2 text-sm text-neutral-600">Donasi baru ditutup; kas yang ada tetap bisa dicairkan.</p>
                  {endError && (
                    <p role="alert" className="mt-3 rounded border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                      {endError}
                    </p>
                  )}
                </div>
              )}
            </section>

            <KasBoard
                title="Kas kampanye ini"
                date={fmtDate(now)}
                inflow={inflow}
                outflow={outflow}
                outflowLabel="Sudah dicairkan"
                balanceLabel="Saldo bisa dicairkan"
                status={
                  integrity?.is_valid === false
                    ? {
                        ok: false,
                        text: `${integrity.broken_blocks} catatan tidak cocok mulai blok #${integrity.first_broken_block}. Donatur melihat kampanye ini bertanda merah.`,
                      }
                    : { ok: true, text: `Buku kas utuh: ${entries.length} catatan cocok setelah dihitung ulang.` }
                }
              />
          </aside>
        )}
      </div>
    </div>
  );
}
