"use client";

import { use, useState } from "react";
import RedFlagBanner from "@/components/red-flag-banner";
import Link from "next/link";
import {
  MapPin,
  Calendar,
  Cpu,
  ShieldCheck,
  Share2,
  Heart,
  ArrowRight,
  Receipt,
  TrendingDown,
  TrendingUp,
  Building2,
  BadgeCheck,
  Copy,
  Check,
  ChevronRight,
} from "lucide-react";
import type { Campaign, PublicLedgerEntry } from "@/lib/data";
import {
  damagePhotos,
  formatDateTimeWIB,
  formatPercent,
  isInflow,
  ledgerSummary,
  ledgerTitle,
} from "@/lib/campaign-ui";
import CampaignGallery from "@/components/campaign-gallery";


export default function CampaignDetailView({
  params,
  campaign,
  ledger,
}: {
  params: { id: string };
  campaign: Campaign;
  ledger: PublicLedgerEntry[];
}) {
  const campaignId = params.id;

  const [copied, setCopied] = useState(false);

  const dmgPhotos = damagePhotos(campaign);
  const { donations } = ledgerSummary(ledger);
  // 3 mutasi terbaru (ledger dari backend urut terlama -> terbaru)
  const recentLedger = ledger.slice(-3).reverse();

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const daysLeft = campaign?.end_date ? Math.max(0, Math.ceil((new Date(campaign.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 0;
  const collectedAmount = campaign?.collected_amount || 0;
  const targetAmount = campaign?.target_amount || 0;
  const percentage = Math.min(
    100,
    Math.round((collectedAmount / targetAmount) * 100)
  );

  const formatRupiah = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "-";
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(dateStr));
  };

  return (
    <div className="pt-24 px-6 md:px-12 lg:px-30 pb-20 min-h-screen">
      {/* Breadcrumb sederhana */}
      <nav className="flex items-center gap-2 text-xs text-neutral-500 mb-6">
        <Link href="/" className="hover:text-neutral-900 transition-colors">
          Beranda
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link
          href="/campaigns"
          className="hover:text-neutral-900 transition-colors"
        >
          Kampanye
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-neutral-900 font-medium">
          {campaign?.title}
        </span>
      </nav>

      {/* 2 Kolom (~65% kiri & ~35% kanan) */}
      <div className="flex flex-col lg:flex-row gap-10 items-start">
        {/* KOLOM KIRI (~65% Width) */}
        <div className="w-full lg:w-[65%] space-y-8">
          {/* A. Header Kampanye & Tag Lokasi */}
          <div className="space-y-3">
            <h1 className="text-2xl md:text-3xl font-bold text-neutral-900 leading-tight">
              {campaign?.title}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-600">
              <div className="flex items-center gap-1.5 font-medium text-neutral-800">
                <MapPin className="w-4 h-4 text-neutral-500 shrink-0" />
                <span>{campaign?.mosque?.address}, {campaign?.mosque?.city}</span>
              </div>
              <span className="text-neutral-400">•</span>
              <div className="flex items-center gap-1.5 text-neutral-500">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Diajukan {formatDate(campaign?.created_at)}</span>
              </div>
            </div>
          </div>

          {/* B. Media Showcase */}
          <CampaignGallery photos={campaign?.photos ?? []} />

          {/* C. Card Spesial: Verifikasi AI (Computer Vision) */}
          <div className="bg-gradient-to-br from-neutral-900 to-neutral-800 text-white rounded p-6 border border-neutral-700 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-700/80 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-green-400">
                  <Cpu className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">
                    Laporan Verifikasi Computer Vision
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    Diputuskan otomatis oleh dua model saat proposal diajukan
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="bg-white/5 border border-white/10 rounded p-3.5">
                <span className="text-[11px] uppercase font-semibold text-neutral-400 block mb-1">
                  Model A · Foto Bangunan Masjid
                </span>
                <span className="text-2xl font-bold text-white">
                  {formatPercent(campaign?.p_masjid)}
                </span>
                <p className="text-[11px] text-neutral-400 mt-1">
                  Keyakinan model bahwa foto konteks benar-benar bangunan masjid.
                </p>
              </div>

              <div className="bg-white/5 border border-white/10 rounded p-3.5">
                <span className="text-[11px] uppercase font-semibold text-neutral-400 block mb-1">
                  Model B · Tingkat Kerusakan
                </span>
                <span className="text-2xl font-bold text-white">
                  {formatPercent(campaign?.p_rusak_mean)}
                </span>
                <p className="text-[11px] text-neutral-400 mt-1">
                  Rata-rata P(Rusak) dari {dmgPhotos.length} foto close-up kerusakan.
                </p>
              </div>
            </div>
          </div>

          {/* D. Narasi & Rincian Kebutuhan */}
          <div className="bg-white rounded p-6 border border-neutral-200 shadow-xs space-y-6">
            <div>
              <h2 className="text-lg font-bold text-neutral-900 mb-3">
                Deskripsi dan Alasan Pengajuan
              </h2>
              <div className="text-neutral-700 text-sm leading-relaxed space-y-3">
                <div className="space-y-2 text-neutral-700 leading-relaxed">
                  {campaign.description ? (
                    campaign.description.split("\n").map((line, index) => {
                      // Jika baris kosong (pengguna menekan Enter 2x), tampilkan jarak antar paragraf
                      if (line.trim() === "") {
                        return <div key={index} className="h-2" />;
                      }
                      return <p key={index}>{line}</p>;
                    })
                  ) : (
                    <p>Tidak ada deskripsi.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* E. Cuplikan Buku Kas Terbuka (Cryptographic Ledger) */}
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
              {recentLedger.length === 0 ? (
                <p className="text-xs text-neutral-400 text-center py-4 border border-dashed border-neutral-200 rounded-xl">
                  Belum ada mutasi kas. Jadilah donatur pertama kampanye ini.
                </p>
              ) : (
                recentLedger.map((tx) => {
                  const inflow = isInflow(tx);
                  return (
                    <div
                      key={tx.ledger_id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-neutral-200 bg-neutral-50/60 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                            inflow ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                          }`}
                        >
                          {inflow ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-neutral-900 truncate">{ledgerTitle(tx)}</p>
                          <p className="text-[11px] text-neutral-500">
                            {formatDateTimeWIB(tx.timestamp)} • Blok #{String(tx.ledger_id).padStart(3, "0")}
                            {!inflow && tx.receipt_photo_url ? " • Nota terlampir" : ""}
                          </p>
                        </div>
                      </div>
                      <span className={`font-semibold text-sm shrink-0 ${inflow ? "text-green-600" : "text-neutral-900"}`}>
                        {inflow ? "+" : "-"}
                        {formatRupiah(tx.amount)}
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
                <span>Lihat seluruh Nota Belanja & Audit Mutasi Kas</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 2. KOLOM KANAN (~35% Width - Sticky Panel) */}
        {/* ======================================================== */}
        <div className="w-full lg:w-[35%] lg:sticky lg:top-24 space-y-6 self-start">
          {/* A & B. Panel Donasi & Aksi Utama */}
          <div className="bg-white rounded p-6 border border-neutral-300 shadow-sm space-y-6">
            {/* A. Ringkasan Angka Donasi */}
            <div className="space-y-4">
              <div>
                <span className="text-xs uppercase font-semibold tracking-wider text-neutral-500">
                  Donasi Terkumpul
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-neutral-900 tracking-tight">
                    {formatRupiah(campaign?.collected_amount || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs text-neutral-500 mt-1">
                  <span>
                    dari target <strong>{formatRupiah(campaign?.target_amount || 0)}</strong>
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
                  <strong>{donations}</strong> Donasi
                </span>
                <span>
                  {daysLeft > 0 ? `Sisa ${daysLeft} hari lagi`: "Kampanye telah berakhir"}
                </span>
              </div>
            </div>

            {/* B. Tombol Aksi Utama */}
            <div className="space-y-2.5 pt-2 border-t border-neutral-200">
              <RedFlagBanner integrity={campaign.ledger_integrity} campaignId={campaign.proposal_id} />
              <Link
                href={`/campaigns/${campaignId}/donate`}
                className="w-full bg-black text-white text-sm font-semibold py-3 px-4 rounded flex items-center justify-center gap-2 hover:bg-neutral-800 transition-colors shadow-xs"
              >
                <Heart className="w-4 h-4 fill-white" />
                <span>Donasi Sekarang</span>
              </Link>

              <button
                onClick={handleShare}
                className="w-full border border-neutral-300 bg-white text-neutral-800 text-sm font-semibold py-2.5 px-4 rounded flex items-center justify-center gap-2 hover:bg-neutral-100 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-green-600" />
                    <span className="text-green-600">Tautan Berhasil Disalin!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 text-neutral-600" />
                    <span>Bagikan Kampanye</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* C. Profil Takmir & Badge Kepercayaan */}
          <div className="bg-white rounded p-5 border border-neutral-200 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-neutral-900 text-white flex items-center justify-center shrink-0 font-bold text-base">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-semibold text-sm text-neutral-900 truncate">
                    {campaign.mosque?.takmir?.full_name}
                  </h4>
                  <BadgeCheck className="w-4 h-4 text-blue-600 shrink-0" />
                </div>
                <p className="text-xs text-neutral-500">
                  Pengurus {campaign.mosque?.mosque_name}
                </p>
              </div>
            </div>

            <div className="bg-neutral-50 rounded p-3 border border-neutral-200/80 space-y-1.5 text-xs text-neutral-600">
              <div className="flex justify-between">
                <span className="text-neutral-500">Email:</span>
                <span className="text-neutral-700 font-medium">{campaign.mosque?.takmir?.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">No HP:</span>
                <span className="text-neutral-700 font-medium">{campaign.mosque?.takmir?.phone_number}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}