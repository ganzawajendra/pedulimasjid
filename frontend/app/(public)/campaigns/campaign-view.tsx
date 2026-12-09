"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import CampaignCard from "@/components/campaign-card";
import { coverPhoto, formatPercent } from "@/lib/campaign-ui";
import { Campaign } from "@/lib/data";

export default function CampaignView({ activeCampaign }: { activeCampaign: Campaign[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [damageFilter, setDamageFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [sortBy, setSortBy] = useState("urgent");

  console.log(activeCampaign)

  return (
    <div className="pt-24 px-6 md:px-12 lg:px-30 pb-20 min-h-screen">
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-neutral-900 leading-tight">
          Daftar Rumah Ibadah Terverifikasi
        </h1>
        <p className="text-neutral-600 max-w-3xl text-sm leading-relaxed">
          Seluruh kampanye renovasi dan perbaikan fasilitas telah divalidasi
          kondisi kerusakannya secara objektif menggunakan Computer Vision.
          Pilih rumah ibadah dan pantau akuntabilitas mutasi kasnya secara
          terbuka.
        </p>
      </div>

      {/* Filter and Search */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3">
        {/* Kolom Input Pencarian */}
        <div className="lg:col-span-5 relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama masjid atau kabupaten/kota..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>

        {/* Dropdown Filter 1 — Tingkat Kerusakan (Kategori CNN) */}
        <div className="lg:col-span-3">
          <select
            value={damageFilter}
            onChange={(e) => setDamageFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-black"
          >
            <option value="all">Semua Tingkat Kerusakan</option>
            <option value="rusak-berat">Rusak Berat (Prioritas Utama)</option>
            <option value="rusak-sedang">Rusak Sedang</option>
            <option value="rusak-ringan">Restorasi / Renovasi Ringan</option>
          </select>
        </div>

        {/* Dropdown Filter 2 — Wilayah / Provinsi */}
        <div className="lg:col-span-2">
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-black"
          >
            <option value="all">Semua Wilayah</option>
            <option value="diy">D.I. Yogyakarta</option>
            <option value="jateng">Jawa Tengah</option>
            <option value="jatim">Jawa Timur</option>
            <option value="jabar">Jawa Barat</option>
            <option value="banten">Banten</option>
            <option value="dki">DKI Jakarta</option>
            <option value="luar-jawa">Luar Jawa</option>
          </select>
        </div>

        {/* Dropdown Urutkan (Sorting) */}
        <div className="lg:col-span-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-black"
          >
            <option value="urgent">Paling Mendesak</option>
            <option value="least-collected">Terkumpul Paling Sedikit</option>
            <option value="almost-funded">Hampir Terpenuhi</option>
            <option value="newest">Paling Baru Diajukan</option>
          </select>
        </div>
      </div>

      {/* Grid Campaign */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {activeCampaign.length === 0 ? (
          <div className="lg:col-span-3 flex flex-col items-center justify-center py-16">
            <p className="text-neutral-500">Tidak ada kampanye aktif saat ini.</p>
          </div>
        ) : (
          activeCampaign.map((campaign) => (
            <CampaignCard
            key={campaign.proposal_id}
            id={campaign.proposal_id}
            title={campaign.title}
            location={campaign.mosque?.city || "Lokasi tidak tersedia"}
            badgeText={
              campaign.p_rusak_mean != null
                ? `Terverifikasi AI: rusak ${formatPercent(campaign.p_rusak_mean, 0)}`
                : "Terverifikasi"
            }
            collectedAmount={campaign.collected_amount}
            targetAmount={campaign.target_amount}
            imageSrc={coverPhoto(campaign)}
            redFlag={campaign.ledger_integrity?.is_valid === false}
          />
        )))}
      </div>
    </div>
  );
}