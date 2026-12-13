"use client"
import { useState } from "react";
import Link from "next/link";
import type { Me, Mosque, Campaign, TransactionLedger } from "@/lib/data";
import { formatDateTimeWIB, formatRupiah, isInflow, ledgerSummary, ledgerTitle } from "@/lib/campaign-ui";
import KasBoard from "@/components/kas-board";
import { jakarta } from "@/lib/fonts";

export default function DashboardView({
  me,
  mosque,
  campaign,
  transactionLedger = [],
}: {
  me: Me;
  mosque?: Mosque;
  campaign?: Campaign;
  transactionLedger?: TransactionLedger[];
}) {
  const [copied, setCopied] = useState(false);
  const [now] = useState(() => Date.now());

  const greeting = (
    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">
      Assalamu&apos;alaikum, {me?.full_name ?? "Pengurus"}
    </h1>
  );

  if (!mosque || !campaign) {
    const next = !mosque
      ? { text: "Daftarkan masjid Anda terlebih dahulu agar bisa mengajukan renovasi.", href: "/dashboard/mosques/create", cta: "Daftarkan masjid" }
      : { text: `${mosque.mosque_name} belum memiliki kampanye yang berjalan.`, href: "/dashboard/campaigns/new", cta: "Ajukan renovasi" };
    return (
      <div className={`${jakarta.className} max-w-3xl mx-auto space-y-4`}>
        {greeting}
        <p className="text-neutral-700">{next.text}</p>
        <Link href={next.href} className="inline-block rounded bg-hijau px-5 py-2.5 font-semibold text-white hover:bg-papan-tepi">
          {next.cta}
        </Link>
      </div>
    );
  }

  // Endpoint mengembalikan mutasi semua kampanye takmir; ambil milik kampanye aktif saja.
  const entries = transactionLedger.filter((tx) => tx.proposal_id === campaign.proposal_id);
  const { inflow, outflow, donations } = ledgerSummary(entries);
  const recent = [...entries].sort((a, b) => b.ledger_id - a.ledger_id).slice(0, 5);

  const percentage = campaign.target_amount > 0 ? Math.min(100, Math.round((campaign.collected_amount / campaign.target_amount) * 100)) : 0;
  const daysLeft = Math.max(0, Math.ceil((new Date(campaign.end_date).getTime() - now) / 86_400_000));
  const integrity = campaign.ledger_integrity;
  const today = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(now);

  const copyLink = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/campaigns/${campaign.proposal_id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`${jakarta.className} max-w-6xl mx-auto space-y-10`}>
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          {greeting}
          <p className="text-neutral-700">
            Kampanye berjalan:{" "}
            <Link href={`/dashboard/campaigns/mine/${campaign.proposal_id}`} className="font-semibold text-hijau underline underline-offset-4">
              {campaign.title}
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/dashboard/expenses/new" className="rounded bg-hijau px-5 py-2.5 font-semibold text-white hover:bg-papan-tepi">
            Catat pencairan
          </Link>
          <button
            type="button"
            onClick={copyLink}
            className="rounded border border-neutral-300 bg-white px-5 py-2.5 font-semibold text-neutral-800 hover:bg-neutral-50 cursor-pointer"
          >
            {copied ? "Tautan disalin" : "Salin tautan donasi"}
          </button>
        </div>
      </header>

      {/* Progres penggalangan */}
      <section aria-label="Progres penggalangan">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="text-neutral-900">
            <span className="text-2xl font-extrabold">{formatRupiah(campaign.collected_amount)}</span>{" "}
            <span className="text-neutral-600">terkumpul dari {formatRupiah(campaign.target_amount)}</span>
          </p>
          <p className="text-neutral-600">
            {donations} donasi, {daysLeft > 0 ? `${daysLeft} hari lagi` : "berakhir hari ini"}
          </p>
        </div>
        <div className="mt-3 h-2.5 rounded-full bg-neutral-200 overflow-hidden" role="progressbar" aria-valuenow={percentage} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-hijau" style={{ width: `${percentage}%` }} />
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] items-start">
        <KasBoard
          title="Kas kampanye ini"
          date={today}
          inflow={inflow}
          outflow={outflow}
          outflowLabel="Sudah dicairkan"
          balanceLabel="Saldo bisa dicairkan"
          status={
            !integrity || integrity.is_valid
              ? { ok: true, text: `Buku kas utuh: ${integrity?.total_blocks ?? entries.length} catatan cocok setelah dihitung ulang.` }
              : {
                  ok: false,
                  text: `${integrity.broken_blocks} catatan tidak cocok mulai blok #${integrity.first_broken_block}. Donatur melihat kampanye ini bertanda merah.`,
                }
          }
        />

        <section className="min-w-0 rounded-md border border-neutral-200 bg-white">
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
            <Link href={`/audit/${campaign.proposal_id}`} className="font-semibold text-hijau underline underline-offset-4">
              Buka buku kas lengkap
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
