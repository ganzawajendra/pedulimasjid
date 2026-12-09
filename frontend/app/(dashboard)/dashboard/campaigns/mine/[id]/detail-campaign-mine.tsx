"use client"
import CampaignStatusBadge from "@/components/campaign-status-badge";
import type { Campaign, TransactionLedger } from "@/lib/data";
import { ArrowRight, Building2, Calendar, ChevronRight, Cpu, Receipt, ShieldCheck, TrendingDown, TrendingUp, Wallet, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { endCampaignAction } from "./actions";
import Link from "next/link";
import CampaignGallery from "@/components/campaign-gallery";
import RedFlagBanner from "@/components/red-flag-banner";
import {
  REJECTED_BY_LABEL,
  STATUS_LABEL,
  damagePhotos,
  formatPercent,
  isInflow,
  ledgerSummary,
  ledgerTitle,
} from "@/lib/campaign-ui";

export default function DetailCampaignMineView({
    campaign,
    transactionLedger = [],
} : {
    campaign?: Campaign,
    transactionLedger?: TransactionLedger[]}) {

  // State
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // Kalkulasi progres donasi
  const collectedAmount = campaign?.collected_amount ?? 0;
  const targetAmount = campaign?.target_amount ?? 0;
  const percentage = targetAmount > 0 ? Math.min(100, Math.round((collectedAmount / targetAmount) * 100)) : 0;
  const campaignId = campaign?.proposal_id ?? 0;
  const statusLabel = campaign?.status ? STATUS_LABEL[campaign.status] : "Status Tidak Diketahui";
  const dmgPhotos = campaign ? damagePhotos(campaign) : [];
  // const startDateCampaign = String(campaign?.created_at);

  const endDate = campaign?.end_date ?? "";
  const daysLeft = endDate
    ? Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  // /transactions/ledger berisi transaksi semua kampanye takmir; ambil milik kampanye ini saja
  const campaignLedger = (transactionLedger ?? []).filter((tx) => tx.proposal_id === campaignId);
  const { balance, donations: totalDonations } = ledgerSummary(campaignLedger);
  const canWithdraw = campaign?.status === "active" || campaign?.status === "funded";

  const recentTransactions = [...campaignLedger].sort((a, b) => b.ledger_id - a.ledger_id).slice(0, 3);

  const formatRupiah = (num: number) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(num);

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "-";
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(dateStr));
  };

  const handleEndCampaignAction = async (campaignId: number) => {
    const confirmEnd = window.confirm(
      "Apakah anda yakin ingin mengakhiri kampanye ini lebih awal?"
    )

    if (!confirmEnd) return;

    setLoading(true)
    const result = await endCampaignAction(campaignId)
    setLoading(false)

    if (result.success) {
      alert("Kampanye berhasil diakhiri.");
      router.refresh(); // Refresh halaman untuk memperbarui data dashboard
    } else {
      alert(`Gagal mengakhiri kampanye: ${result.error}`);
    }
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <nav className="flex items-center gap-2 text-xs text-neutral-500">
            <Link href="/dashboard" className="hover:text-neutral-900 transition-colors">
              Dashboard
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link href={`/dashboard/campaigns/mine/${campaignId}`} className="hover:text-neutral-900 transition-colors">
              Kampanye Saya
            </Link>
          </nav>
      {/* 2 Kolom (~65% kiri & ~35% kanan) */}
      <div className="flex flex-col lg:flex-row gap-10 items-start">
        {/* ======================================================== */}
        {/* KOLOM KIRI (~65% Width - Sticky Panel) */}
        {/* ======================================================== */}
        <div className="w-full lg:w-[65%] space-y-8">
          {/* A. Header Kampanye & Tag Lokasi */}
          <div className="bg-white rounded p-6 sm:p-8 border border-neutral-200 space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
              {campaign?.title ?? "Judul Kampanye"}
            </h1>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm text-neutral-600 leading-relaxed">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Berakhir {formatDate(campaign?.end_date)}</span>
            </div>
          </div>

          {campaign && (
            <RedFlagBanner integrity={campaign.ledger_integrity} campaignId={campaign.proposal_id} />
          )}

          {/* B. Panel Penolakan (hanya untuk kampanye ditolak) */}
          {campaign?.status === "rejected" && (
            <div className="bg-red-50 border border-red-200 rounded p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-red-800">
                <XCircle className="w-5 h-5 shrink-0" />
                <h2 className="font-semibold text-sm">Kampanye ditolak otomatis</h2>
              </div>
              {campaign.rejected_by && (
                <p className="text-xs text-red-800">
                  Ditolak oleh <strong>{REJECTED_BY_LABEL[campaign.rejected_by]}</strong>
                </p>
              )}
              {campaign.rejection_reason && (
                <p className="text-sm text-red-900">{campaign.rejection_reason}</p>
              )}
            </div>
          )}

          {/* Media Showcase */}
          <CampaignGallery photos={campaign?.photos ?? []} />

          {/* C. Detail Kampanye */}
          <div className="bg-white rounded p-6 border border-neutral-200 shadow-xs space-y-6">
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-neutral-700" />
                <h2 className="text-xl font-semibold text-neutral-900">
                  Detail Kampanye
                </h2>
              </div>
              <hr className="border-neutral-300 my-3"/>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="text-xs font-semibold tracking-wider uppercase text-neutral-500">Judul Kampanye</span>
                  <p className="text-sm font-medium">{campaign?.title}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold tracking-wider uppercase text-neutral-500">Target Donasi</span>
                  <p className="text-sm font-medium">{formatRupiah(campaign?.target_amount ?? 0)}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-xs font-semibold tracking-wider uppercase text-neutral-500">Deskripsi</span>
                  <p className="text-sm font-medium">{campaign?.description}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold tracking-wider uppercase text-neutral-500">Tanggal Pengajuan</span>
                  <p className="text-sm font-medium">{formatDate(campaign?.created_at ?? "")}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold tracking-wider uppercase text-neutral-500">Tanggal Berakhir</span>
                  <p className="text-sm font-medium">{formatDate(campaign?.end_date ?? "")}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold tracking-wider uppercase text-neutral-500">Status</span>
                  <p className="text-sm font-medium">{statusLabel}</p>
                </div>
              </div>
              <div>

              </div>
            </div>
          </div>

          {/* D. Cuplikan Buku Kas Terbuka (Cryptographic Ledger) */}
          <div className="bg-white rounded p-6 border border-neutral-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-neutral-700" />
                <h3 className="font-bold text-neutral-900 text-base">
                  Cuplikan Buku Kas Terbuka
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-500 bg-neutral-100 px-2 py-1 rounded">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                SHA-256 Ledger
              </span>
            </div>

            <p className="text-xs text-neutral-500">
              Setiap rupiah mutasi kas masuk dan nota belanja fisik tercatat
              secara transparan tanpa celah penyuntingan sepihak.
            </p>

            <div className="space-y-2.5">
              {recentTransactions.length === 0 ? (
                <p className="text-xs text-neutral-400 text-center py-4">Belum ada transaksi tercatat.</p>
              ) : (
                recentTransactions.map((tx) => {
                  const inflow = isInflow(tx);
                  return (
                    <div key={tx.ledger_id} className="flex items-center justify-between p-3 rounded-xl border border-neutral-200 bg-neutral-50/60 text-xs">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                          inflow ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                        }`}>
                          {inflow ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="font-semibold text-neutral-900">
                            {ledgerTitle(tx)}
                          </p>
                          <p className="text-[11px] text-neutral-500">
                            {formatDate(tx.timestamp)} • Blok #{String(tx.ledger_id).padStart(3, "0")}
                          </p>
                        </div>
                      </div>
                      <span className={`font-semibold text-sm ${
                        inflow ? "text-green-600" : "text-neutral-900"
                      }`}>
                        {inflow ? "+" : "-"}{formatRupiah(Number(tx.amount) || 0)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <Link
                href={`/audit/${campaignId}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:text-neutral-600 transition-colors"
              >
                <span>Lihat seluruh Nota Belanja & Audit Mutasi</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* KOLOM KANAN (~35% Width - Sticky Panel) */}
        {/* ======================================================== */}
        <div className="w-full lg:w-[35%] lg:sticky lg:top-24 space-y-6 self-start">
          {/* A & B. Panel Donasi & Aksi Utama */}
          <div className="bg-white rounded p-4 sm:p-6 border border-neutral-200 space-y-6">
            {/* A. Ringkasan Angka Donasi */}
            <div className="space-y-4">
              <div>
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                  Donasi Terkumpul
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold text-neutral-900 tracking-tight">
                    {formatRupiah(collectedAmount)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs text-neutral-500 mt-1">
                  <span>
                    dari target <strong>{targetAmount > 0 ? formatRupiah(targetAmount) : "-"}</strong>
                  </span>
                  <span className="font-semibold text-neutral-800">
                    {percentage}%
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-neutral-200 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-green-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <div className="flex justify-between items-center text-xs text-neutral-600 pt-1">
                <span>
                  <strong>{totalDonations}</strong> Donasi
                </span>
                <span>
                  Sisa <strong>{daysLeft > 0 ? `${daysLeft} hari lagi` : "Berakhir"}</strong>
                </span>
              </div>
            </div>

            {/* B. Kas & Audit */}
            {canWithdraw && (
              <div className="space-y-2.5 pt-2 border-t border-neutral-200">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-neutral-600">
                    <Wallet className="w-4 h-4 text-emerald-700" />
                    Saldo kas
                  </span>
                  <strong className="text-emerald-700 text-sm">{formatRupiah(balance)}</strong>
                </div>
                <Link
                  href={`/dashboard/expenses/new?campaign=${campaignId}`}
                  className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2 px-4 w-full rounded"
                >
                  <Receipt className="w-4 h-4" />
                  Catat Pencairan Kas
                </Link>
                <Link
                  href={`/audit/${campaignId}`}
                  className="flex items-center justify-center gap-2 border border-neutral-300 hover:bg-neutral-50 text-neutral-900 text-xs font-semibold py-2 px-4 w-full rounded"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Audit & Verifikasi Rantai Hash
                </Link>
              </div>
            )}

            {/* C. Akhiri Kampanye */}
            {campaign?.status === "active" && (
            <div className="space-y-2.5 pt-2 border-t border-neutral-200">
              <button
                onClick={() => handleEndCampaignAction(campaignId)}
                disabled={loading}
                className="bg-red-600 hover:bg-red-800 text-white text-xs font-semibold py-2 px-4 w-full rounded cursor-pointer disabled:opacity-50"
              >
                {loading ? "Memproses..." : "Akhiri Kampanye"}
              </button> 
            </div>
            )}
          </div>

          {/* C. Hasil Verifikasi ML */}
          <div className="bg-gradient-to-br from-neutral-900 to-neutral-800 text-white rounded p-6 border border-neutral-700 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 border-b border-neutral-700/80 pb-4">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-green-400">
                <Cpu className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-xs uppercase tracking-wider">
                Hasil Verifikasi Model
              </h3>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[11px] uppercase font-semibold text-neutral-400 block">
                  Model A · P(Masjid)
                </span>
                <span className="text-xl font-bold">{formatPercent(campaign?.p_masjid)}</span>
              </div>
              <div>
                <span className="text-[11px] uppercase font-semibold text-neutral-400 block">
                  Model B · Rata-rata P(Rusak)
                </span>
                <span className="text-xl font-bold">
                  {campaign?.p_rusak_mean != null ? formatPercent(campaign.p_rusak_mean) : "Tidak dijalankan"}
                </span>
              </div>
              {dmgPhotos.some((p) => p.p_rusak != null) && (
                <ul className="space-y-1 pt-1 border-t border-neutral-700/80 text-xs">
                  {dmgPhotos.map((p, i) => (
                    <li key={p.photo_id} className="flex justify-between text-neutral-300">
                      <span>Foto kerusakan {i + 1}</span>
                      <span className="font-mono">{formatPercent(p.p_rusak)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}