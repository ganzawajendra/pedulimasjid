"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  ArrowRight,
  Database,
  Lock,
  Building2,
  CheckCircle2,
  ChevronRight,
  AlertTriangle,
  Sparkles,
  Fingerprint,
  TrendingUp,
  Check,
  Copy,
} from "lucide-react";
import { formatDateTimeWIB, formatPercent, formatRupiah } from "@/lib/campaign-ui";

/** Ringkasan buku kas satu kampanye publik (dihitung dari data backend). */
export type DirectoryItem = {
  id: number;
  title: string;
  mosqueName: string;
  location: string;
  pRusak: number | null;
  /** false = red flag: verifikasi hash chain kampanye ini gagal */
  isValid: boolean;
  brokenBlocks: number;
  inflow: number;
  outflow: number;
  totalBlocks: number;
  latestHash: string | null;
  imageSrc: string;
};

/** Satu blok transaksi yang dapat dilacak dari hash-nya. */
export type TrackedTx = {
  hash: string;
  blockId: number;
  timestamp: string;
  campaignId: number;
  campaignTitle: string;
  location: string;
  amount: number;
  inflow: boolean;
  title: string;
  campaignValid: boolean;
};

const MIN_QUERY = 8; // minimal 8 karakter hash agar pencarian tidak asal cocok

export default function AuditPortal({
  directory,
  transactions,
}: {
  directory: DirectoryItem[];
  transactions: TrackedTx[];
}) {
  // State Pencarian Hash Transaksi
  const [lookupQuery, setLookupQuery] = useState("");
  const [searchResult, setSearchResult] = useState<TrackedTx | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  // State Filter Direktori Masjid
  const [searchDirectory, setSearchDirectory] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "valid" | "tampered">("all");

  /** Cari blok dari awalan current_hash (min. 8 karakter) atau nomor blok (#11). */
  const findTx = (query: string): TrackedTx | null => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    if (/^\d{1,6}$/.test(q)) return transactions.find((t) => t.blockId === Number(q)) ?? null;
    if (q.length < MIN_QUERY) return null;
    return transactions.find((t) => t.hash.toLowerCase().startsWith(q)) ?? null;
  };

  const handleSearchLookup = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!lookupQuery.trim()) return;
    setHasSearched(true);
    setSearchResult(findTx(lookupQuery));
  };

  const handleSampleClick = (sampleQuery: string) => {
    setLookupQuery(sampleQuery);
    setHasSearched(true);
    setSearchResult(findTx(sampleQuery));
  };

  const handleCopy = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    }
  };

  // Filter Data Direktori
  const filteredDirectory = directory.filter((item) => {
    const q = searchDirectory.toLowerCase();
    const matchText =
      item.title.toLowerCase().includes(q) ||
      item.mosqueName.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q);
    if (statusFilter === "valid") return matchText && item.isValid;
    if (statusFilter === "tampered") return matchText && !item.isValid;
    return matchText;
  });

  // Ringkasan seluruh platform
  const totalAuditedFunds = directory.reduce((acc, c) => acc + c.inflow, 0);
  const totalLockedBlocks = directory.reduce((acc, c) => acc + c.totalBlocks, 0);
  const flagged = directory.filter((c) => !c.isValid).length;
  const samples = transactions.slice(-2).reverse();

  return (
    <div className="pt-24 px-4 sm:px-6 md:px-12 lg:px-24 pb-24 min-h-screen bg-neutral-50/50">
      <div className="max-w-6xl mx-auto space-y-12">
        {/* ================================================================= */}
        {/* 1. HEADER & PENGANTAR PROTOKOL INTEGRITAS (PAGE HERO)            */}
        {/* ================================================================= */}
        <section className="space-y-4">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs text-neutral-500">
            <Link href="/" className="hover:text-neutral-900 transition-colors">
              Beranda
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-neutral-900 font-semibold">Audit & Transparansi</span>
          </nav>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-neutral-900 tracking-tight">
                Portal Audit & Transparansi Keuangan Terbuka
              </h1>
              <span className="inline-flex items-center gap-1.5 bg-neutral-900 text-white text-xs font-mono px-3 py-1 rounded-full">
                <Database className="w-3.5 h-3.5 text-emerald-400" />
                Public Ledger
              </span>
            </div>
            <p className="text-sm sm:text-base text-neutral-600 max-w-4xl leading-relaxed">
              Platform PeduliMasjid menerapkan struktur data <strong>Cryptographic Hash Chain (SHA-256)</strong> pada
              pencatatan keuangan. Seluruh mutasi donasi masuk dan pencairan belanja material terikat secara
              matematis guna menjamin integritas data yang tahan manipulasi <em>(tamper-evident)</em>.
            </p>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 2. RINGKASAN STATUS INTEGRITAS PLATFORM (GLOBAL METRICS BAR)      */}
        {/* ================================================================= */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Kartu 1: Status Sistem */}
          <div className="bg-white rounded-2xl p-5 border border-neutral-200 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-[11px] font-bold uppercase tracking-wider">Status Sistem</span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  flagged ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {flagged ? <ShieldAlert className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
              </div>
            </div>
            <div>
              <span className={`text-lg sm:text-xl font-extrabold block ${flagged ? "text-red-700" : "text-emerald-700"}`}>
                {directory.length - flagged}/{directory.length} Rantai Utuh
              </span>
              <p className="text-[11px] text-neutral-500 font-medium mt-0.5">
                {flagged ? `${flagged} kampanye red flag (data kas diubah)` : "Tidak ada manipulasi terdeteksi"}
              </p>
            </div>
          </div>

          {/* Kartu 2: Total Dana Diaudit */}
          <div className="bg-white rounded-2xl p-5 border border-neutral-200 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-[11px] font-bold uppercase tracking-wider">Total Dana Diaudit</span>
              <div className="w-8 h-8 rounded-lg bg-green-100 text-green-700 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div>
              <span className="text-lg sm:text-xl font-extrabold text-neutral-900 block tracking-tight">
                {formatRupiah(totalAuditedFunds)}
              </span>
              <p className="text-[11px] text-neutral-500 font-medium mt-0.5">
                Akumulasi Seluruh Donasi Masuk
              </p>
            </div>
          </div>

          {/* Kartu 3: Transaksi Terkunci */}
          <div className="bg-white rounded-2xl p-5 border border-neutral-200 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-[11px] font-bold uppercase tracking-wider">Transaksi Terkunci</span>
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
            </div>
            <div>
              <span className="text-lg sm:text-xl font-extrabold text-neutral-900 block tracking-tight">
                {totalLockedBlocks} Blok SHA-256
              </span>
              <p className="text-[11px] text-neutral-500 font-medium mt-0.5">
                Donasi Masuk & Nota Belanja
              </p>
            </div>
          </div>

          {/* Kartu 4: Rumah Ibadah Terverifikasi */}
          <div className="bg-white rounded-2xl p-5 border border-neutral-200 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-[11px] font-bold uppercase tracking-wider">Rumah Ibadah</span>
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
            </div>
            <div>
              <span className="text-lg sm:text-xl font-extrabold text-neutral-900 block tracking-tight">
                {directory.length} Kampanye Aktif
              </span>
              <p className="text-[11px] text-neutral-500 font-medium mt-0.5">
                Buku Kas Terbuka Aktif
              </p>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 3. ALAT PELACAKAN HASH TRANSAKSI (GLOBAL TRANSACTION LOOKUP)      */}
        {/* ================================================================= */}
        <section className="bg-gradient-to-br from-neutral-900 to-neutral-800 text-white rounded-3xl p-6 sm:p-8 border border-neutral-700 shadow-sm space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-wider">
              <Fingerprint className="w-4 h-4" />
              <span>Verifikasi Kriptografis Mandiri</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Lacak & Verifikasi Transaction Hash ID Anda
            </h2>
            <p className="text-xs sm:text-sm text-neutral-300 max-w-3xl leading-relaxed">
              Masukkan hash blok (minimal 8 karakter awal) yang Anda terima saat berdonasi, atau nomor blok,
              untuk memastikan transaksi Anda tercatat di buku kas publik.
            </p>
          </div>

          {/* Form Pencarian Hash */}
          <form onSubmit={handleSearchLookup} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="Masukkan hash blok SHA-256 (min. 8 karakter) atau nomor blok, contoh: #11"
                  className="w-full pl-11 pr-4 py-3.5 bg-neutral-950/80 border border-neutral-700 rounded-2xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-hidden focus:border-emerald-400 font-mono transition-colors"
                />
              </div>
              <button
                type="submit"
                className="bg-emerald-500 hover:bg-emerald-400 active:scale-98 text-neutral-950 font-bold text-xs sm:text-sm py-3.5 px-6 rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-50 shadow-xs"
              >
                <span>Lacak Transaksi</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Contoh dari transaksi terbaru */}
            {samples.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400 pt-1">
                <span className="text-[11px] font-medium">Coba transaksi terbaru:</span>
                {samples.map((t) => (
                  <button
                    key={t.blockId}
                    type="button"
                    onClick={() => handleSampleClick(t.hash)}
                    className="font-mono text-[11px] bg-white/10 hover:bg-white/20 text-emerald-300 px-2 py-0.5 rounded transition-colors"
                  >
                    #{t.hash.slice(0, 8)}... (Blok #{String(t.blockId).padStart(3, "0")})
                  </button>
                ))}
              </div>
            )}
          </form>

          {/* HASIL PENCARIAN (Muncul saat ditemukan) */}
          {hasSearched && (
            <div className="pt-2 animate-in fade-in slide-in-from-top-3 duration-200">
              {searchResult ? (
                <div
                  className={`bg-neutral-950 rounded-2xl border p-5 sm:p-6 space-y-4 ${
                    searchResult.campaignValid ? "border-emerald-500/40" : "border-red-500/60"
                  }`}
                >
                  {/* Status Header Result */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-800 pb-3">
                    <div className="flex items-center gap-2">
                      {searchResult.campaignValid ? (
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="w-7 h-7 rounded-lg bg-red-500/20 text-red-400 flex items-center justify-center shrink-0">
                          <ShieldAlert className="w-4 h-4" />
                        </div>
                      )}
                      <span
                        className={`text-xs sm:text-sm font-bold ${searchResult.campaignValid ? "text-emerald-400" : "text-red-300"}`}
                      >
                        {searchResult.campaignValid
                          ? `Tercatat di Blok #${String(searchResult.blockId).padStart(3, "0")} dan rantai kampanye utuh`
                          : `Tercatat di Blok #${String(searchResult.blockId).padStart(3, "0")}, tetapi rantai kampanye ini red flag`}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-neutral-400">
                      Blok <strong>#{String(searchResult.blockId).padStart(3, "0")}</strong>
                    </span>
                  </div>

                  {/* Grid Rincian Transaksi Terlacak */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                    <div className="space-y-1">
                      <span className="text-neutral-500 text-[11px] block">Kampanye Tujuan</span>
                      <p className="font-semibold text-white line-clamp-1">{searchResult.campaignTitle}</p>
                      <p className="text-[11px] text-neutral-400">{searchResult.location}</p>
                    </div>

                    <div className="space-y-1">
                      <span className="text-neutral-500 text-[11px] block">Waktu Tercatat & Tipe</span>
                      <p className="font-semibold text-white">{formatDateTimeWIB(searchResult.timestamp)}</p>
                      <p className="text-[11px] text-emerald-400 font-mono">
                        {searchResult.inflow ? "Kas Masuk (Donasi)" : "Kas Keluar (Pencairan)"}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <span className="text-neutral-500 text-[11px] block">Nominal Transaksi</span>
                      <p className="text-base font-extrabold text-white">
                        {formatRupiah(searchResult.amount)}
                      </p>
                      <p className="text-[11px] text-neutral-400 font-mono line-clamp-1">{searchResult.title}</p>
                    </div>
                  </div>

                  {/* Hash String Box & Link Navigasi */}
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-neutral-800 text-xs">
                    <div className="flex items-center gap-2 font-mono text-[11px] text-neutral-300 truncate max-w-xl">
                      <span className="text-neutral-500 shrink-0">Hash:</span>
                      <span className="text-emerald-400 truncate">{searchResult.hash}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(searchResult.hash)}
                        className="p-1 hover:text-white transition-colors shrink-0"
                        title="Salin Hash"
                      >
                        {copiedHash ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <Link
                      href={`/audit/${searchResult.campaignId}`}
                      className="inline-flex items-center gap-1.5 bg-white text-neutral-950 font-bold text-xs px-4 py-2 rounded-xl hover:bg-neutral-200 transition-colors shrink-0 self-start sm:self-auto"
                    >
                      <span>Buka Buku Kas Masjid Ini</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="bg-neutral-950/90 rounded-2xl border border-red-500/40 p-5 text-center space-y-1.5">
                  <AlertTriangle className="w-6 h-6 text-red-400 mx-auto" />
                  <p className="font-bold text-sm text-red-300">Transaksi Tidak Ditemukan</p>
                  <p className="text-xs text-neutral-400">
                    Masukkan minimal {MIN_QUERY} karakter awal hash blok atau nomor blok yang benar. Hanya transaksi kampanye aktif yang dapat dilacak di sini.
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* 4. DIREKTORI AUDIT RUMAH IBADAH (CAMPAIGN LEDGER DIRECTORY)       */}
        {/* ================================================================= */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
                Direktori Buku Kas Rumah Ibadah
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                Pilih masjid untuk menginspeksi seluruh riwayat blok hash dan nota fisik secara transparan
              </p>
            </div>

            {/* Filter & Pencarian Direktori */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative min-w-64">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchDirectory}
                  onChange={(e) => setSearchDirectory(e.target.value)}
                  placeholder="Cari nama masjid atau lokasi..."
                  className="w-full pl-10 pr-3.5 py-2 bg-white border border-neutral-300 rounded-xl text-xs text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:border-neutral-900 transition-colors"
                />
              </div>

              <div className="flex items-center bg-neutral-100 p-1 rounded-xl text-xs font-medium shrink-0">
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    statusFilter === "all"
                      ? "bg-white text-neutral-900 shadow-xs font-semibold"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("valid")}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    statusFilter === "valid"
                      ? "bg-white text-neutral-900 shadow-xs font-semibold"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  Rantai Utuh (Valid)
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("tampered")}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    statusFilter === "tampered"
                      ? "bg-white text-red-700 shadow-xs font-semibold"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  Red Flag
                </button>
              </div>
            </div>
          </div>

          {/* Cards Grid Direktori */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDirectory.length === 0 && (
              <p className="md:col-span-2 lg:col-span-3 text-center text-sm text-neutral-500 py-10">
                Tidak ada kampanye yang cocok dengan filter.
              </p>
            )}
            {filteredDirectory.map((item) => {
              const absorptionRate = item.inflow > 0 ? Math.round((item.outflow / item.inflow) * 100) : 0;

              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-2xl border overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between group ${
                    item.isValid ? "border-neutral-200" : "border-red-400 ring-1 ring-red-300"
                  }`}
                >
                  {/* Thumbnail & Badges Header */}
                  <div>
                    <div className="relative h-40 w-full overflow-hidden bg-neutral-900">
                      <Image
                        src={item.imageSrc}
                        alt={item.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        unoptimized={item.imageSrc.startsWith("/uploads/")}
                        className="object-cover object-center group-hover:scale-105 transition-transform duration-300 opacity-90"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        <span className="bg-black/70 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-full border border-white/20">
                          {item.pRusak != null ? `AI: rusak ${formatPercent(item.pRusak, 0)}` : "Terverifikasi AI"}
                        </span>
                        {item.isValid ? (
                          <span className="bg-emerald-500/90 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                            <ShieldCheck className="w-3 h-3" />
                            Rantai Utuh
                          </span>
                        ) : (
                          <span className="bg-red-600 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                            <ShieldAlert className="w-3 h-3" />
                            Red Flag: {item.brokenBlocks} blok tidak cocok
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-3 left-3 right-3 text-white">
                        <p className="text-[11px] text-neutral-300 font-medium truncate">{item.mosqueName} · {item.location}</p>
                        <h3 className="font-bold text-sm text-white line-clamp-1 leading-snug">{item.title}</h3>
                      </div>
                    </div>

                    {/* Financial Metrics Summary */}
                    <div className="p-5 space-y-4 text-xs">
                      {/* Inflow vs Outflow */}
                      <div className="grid grid-cols-2 gap-3 bg-neutral-50 p-3 rounded-xl border border-neutral-100">
                        <div>
                          <span className="text-[11px] text-neutral-500 block">Total Donasi (Inflow)</span>
                          <span className="font-bold text-neutral-900 text-sm">{formatRupiah(item.inflow)}</span>
                        </div>
                        <div>
                          <span className="text-[11px] text-neutral-500 block">Dana Belanja (Outflow)</span>
                          <span className="font-bold text-neutral-800 text-sm">{formatRupiah(item.outflow)}</span>
                        </div>
                      </div>

                      {/* Progress Bar Penyerapan Dana */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-neutral-600">
                          <span>Dana Terserap:</span>
                          <span className="font-semibold text-neutral-900">{absorptionRate}% ({item.totalBlocks} Blok Transaksi)</span>
                        </div>
                        <div className="w-full bg-neutral-200 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-neutral-900 h-full rounded-full transition-all"
                            style={{ width: `${Math.min(100, absorptionRate)}%` }}
                          />
                        </div>
                      </div>

                      {/* Latest Hash Block */}
                      <div className="pt-1 border-t border-neutral-100 flex items-center justify-between text-[11px] font-mono text-neutral-500">
                        <span>Blok Terakhir:</span>
                        <span className="bg-neutral-100 text-neutral-700 px-1.5 py-0.5 rounded truncate max-w-[140px]">
                          {item.latestHash ? `#${item.latestHash.slice(0, 8)}...${item.latestHash.slice(-4)}` : "Belum ada blok"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tombol Aksi Buka Buku Kas */}
                  <div className="p-5 pt-0">
                    <Link
                      href={`/audit/${item.id}`}
                      className="w-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-xs"
                    >
                      <span>Buka Buku Kas Kriptografis</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ================================================================= */}
        {/* 5. EDUKASI PROTOKOL AUDIT MANDIRI (HOW IT WORKS SECTION)          */}
        {/* ================================================================= */}
        <section className="bg-white rounded-3xl p-6 sm:p-8 border border-neutral-200 shadow-xs space-y-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Arsitektur & Prinsip Kerja</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
              Bagaimana Rantai Kriptografis Menjamin Kejujuran?
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 max-w-3xl leading-relaxed">
              Struktur Linked Hash Chain mengeliminasi potensi manipulasi pembukuan melalui tiga pilar matematis:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
            {/* Langkah 1 */}
            <div className="bg-neutral-50 rounded-2xl p-5 border border-neutral-200 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center font-bold text-sm">
                1
              </div>
              <h3 className="font-bold text-sm text-neutral-900">
                Pencatatan Berantai (Chaining)
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Setiap donasi dan belanja material baru wajib menyertakan hash dari transaksi sebelumnya sebagai input
                kalkulasi SHA-256 berikutnya secara berurutan.
              </p>
            </div>

            {/* Langkah 2 */}
            <div className="bg-neutral-50 rounded-2xl p-5 border border-neutral-200 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center font-bold text-sm">
                2
              </div>
              <h3 className="font-bold text-sm text-neutral-900">
                Perlindungan Anti-Manipulasi (Tamper-Evident)
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Perubahan 1 digit nominal atau rekayasa nota di database internal akan mengubah string SHA-256 secara
                drastis <em>(Avalanche Effect)</em> dan langsung memutus validasi rantai.
              </p>
            </div>

            {/* Langkah 3 */}
            <div className="bg-neutral-50 rounded-2xl p-5 border border-neutral-200 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center font-bold text-sm">
                3
              </div>
              <h3 className="font-bold text-sm text-neutral-900">
                Verifikasi Publik Independen
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Donatur tidak perlu mempercayai pengelola platform secara buta; kalkulasi hash dapat dihitung dan
                diverifikasi ulang secara mandiri kapan saja di peramban web Anda.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}