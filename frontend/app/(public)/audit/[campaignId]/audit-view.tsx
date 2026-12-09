"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  Link as LinkIcon,
  Copy,
  Check,
  X,
  ChevronRight,
  Database,
  Eye,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
  Loader2,
} from "lucide-react";
import type {
  BlockVerificationStatus,
  Campaign,
  LedgerVerification,
  PublicLedgerEntry,
} from "@/lib/data";
import {
  blockPayload,
  formatDateTimeWIB,
  formatRupiah,
  isInflow,
  ledgerSummary,
  ledgerTitle,
  sha256Hex,
  shortHash,
} from "@/lib/campaign-ui";
import { verifyLedgerAction } from "./actions";
import RedFlagBanner from "@/components/red-flag-banner";

type Filter = "all" | "in" | "out";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "in", label: "Kas Masuk" },
  { value: "out", label: "Kas Keluar" },
];

const blockNo = (e: PublicLedgerEntry) => String(e.ledger_id).padStart(3, "0");

const STATUS_BADGE: Record<BlockVerificationStatus, { label: string; className: string }> = {
  VALID: { label: "Hash cocok", className: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  LEGACY: { label: "Blok lama", className: "bg-amber-50 text-amber-800 border-amber-200" },
  HASH_MISMATCH: { label: "Isi berubah", className: "bg-red-50 text-red-700 border-red-200" },
  PREV_LINK_BROKEN: { label: "Tautan putus", className: "bg-red-50 text-red-700 border-red-200" },
  NEXT_LINK_BROKEN: { label: "Hash diganti", className: "bg-red-50 text-red-700 border-red-200" },
  RECEIPT_MISMATCH: { label: "Nota diganti", className: "bg-red-50 text-red-700 border-red-200" },
  RECEIPT_MISSING: { label: "Nota hilang", className: "bg-red-50 text-red-700 border-red-200" },
};

/** Hasil hitung ulang hash di browser pengunjung, tanpa bergantung pada server. */
type LocalCheck =
  | { kind: "legacy" }
  | { kind: "unsupported" }
  | { kind: "done"; payload: string; hash: string; match: boolean };

export default function AuditView({
  campaign,
  ledger,
  initialVerification,
}: {
  campaign: Campaign;
  ledger: PublicLedgerEntry[];
  /** Hasil verifikasi saat halaman dimuat (null bila gagal dihubungi). */
  initialVerification: LedgerVerification | null;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedBlock, setSelectedBlock] = useState<PublicLedgerEntry | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<PublicLedgerEntry | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [verification, setVerification] = useState<LedgerVerification | null>(initialVerification);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifying, startVerify] = useTransition();
  const [localCheck, setLocalCheck] = useState<LocalCheck | null>(null);

  // Blok sebelumnya di rantai kampanye ini (ledger urut terlama -> terbaru)
  const prevBlockOf = new Map(ledger.map((e, i) => [e.ledger_id, i > 0 ? ledger[i - 1].ledger_id : null]));

  const blockResult = new Map(verification?.blocks.map((b) => [b.ledger_id, b]) ?? []);
  const selectedResult = selectedBlock ? blockResult.get(selectedBlock.ledger_id) : undefined;

  const runVerification = () => {
    setVerifyError(null);
    startVerify(async () => {
      const res = await verifyLedgerAction(campaign.proposal_id);
      if (res.ok) setVerification(res.data);
      else setVerifyError(res.error);
    });
  };

  const openBlock = async (e: PublicLedgerEntry) => {
    setSelectedBlock(e);
    setLocalCheck(null);
    if (e.hash_version !== 2) return setLocalCheck({ kind: "legacy" });
    const payload = blockPayload(e);
    const hash = payload ? await sha256Hex(payload) : null;
    if (!payload || !hash) return setLocalCheck({ kind: "unsupported" });
    setLocalCheck({ kind: "done", payload, hash, match: hash === e.current_hash });
  };

  const modalOpen = selectedBlock !== null || selectedReceipt !== null;
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setSelectedBlock(null);
        setSelectedReceipt(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen]);

  const { inflow, outflow, balance, donations, expenses } = ledgerSummary(ledger);
  const expensesWithReceipt = ledger.filter((e) => !isInflow(e) && e.receipt_photo_url).length;

  // Terbaru di atas; backend mengirim urut terlama -> terbaru
  const rows = [...ledger]
    .reverse()
    .filter((e) => (filter === "all" ? true : filter === "in" ? isInflow(e) : !isInflow(e)));

  const mosqueName = campaign.mosque?.mosque_name ?? "Masjid";

  const handleCopy = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    }
  };

  return (
    <div className="pt-24 px-4 sm:px-6 md:px-12 lg:px-24 pb-24 min-h-screen bg-neutral-50/50">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* 1. HEADER */}
        <section className="space-y-6">
          <nav className="flex items-center gap-2 text-xs text-neutral-500">
            <Link href="/" className="hover:text-neutral-900 transition-colors">
              Beranda
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link href="/campaigns" className="hover:text-neutral-900 transition-colors">
              Kampanye
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link
              href={`/campaigns/${campaign.proposal_id}`}
              className="hover:text-neutral-900 transition-colors truncate max-w-xs font-medium"
            >
              {campaign.title}
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-neutral-900 font-semibold">Audit Kas Terbuka</span>
          </nav>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 tracking-tight">
                Buku Kas & Audit Mutasi Terbuka
              </h1>
              <span className="inline-flex items-center gap-1.5 bg-neutral-900 text-white text-xs font-mono px-3 py-1 rounded-full">
                <Database className="w-3.5 h-3.5 text-emerald-400" />
                SHA-256 Hash Chain
              </span>
            </div>
            <p className="text-sm text-neutral-600 max-w-4xl leading-relaxed">
              Mutasi kas masuk (donasi) dan kas keluar (belanja) kampanye{" "}
              <strong className="text-neutral-900">{campaign.title}</strong> oleh {mosqueName}
              {campaign.mosque?.city ? `, ${campaign.mosque.city}` : ""}. Setiap entri menyimpan
              hash entri sebelumnya sehingga perubahan sepihak dapat terdeteksi.
            </p>
          </div>
        </section>

        {/* 2. RINGKASAN SALDO */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          <SummaryCard
            label="Total Kas Masuk (Inflow)"
            icon={<TrendingUp className="w-4 h-4" />}
            iconClass="bg-green-100 text-green-700"
            value={formatRupiah(inflow)}
            note={`Dari ${donations} donasi tercatat`}
          />
          <SummaryCard
            label="Total Kas Keluar (Outflow)"
            icon={<TrendingDown className="w-4 h-4" />}
            iconClass="bg-red-100 text-red-700"
            value={formatRupiah(outflow)}
            note={
              expenses === 0
                ? "Belum ada pengeluaran tercatat"
                : `${expenses} pengeluaran, ${expensesWithReceipt} dengan nota`
            }
          />
          <SummaryCard
            label="Saldo Kas (Balance)"
            icon={<Wallet className="w-4 h-4" />}
            iconClass="bg-blue-100 text-blue-700"
            value={formatRupiah(balance)}
            valueClass="text-emerald-600"
            note="Kas masuk dikurangi kas keluar"
          />
        </section>

        <RedFlagBanner
          integrity={
            verification
              ? {
                  is_valid: verification.is_valid,
                  total_blocks: verification.total_blocks,
                  broken_blocks: verification.blocks.filter((b) => b.status !== "VALID" && b.status !== "LEGACY").length,
                  first_broken_block:
                    verification.blocks.find((b) => b.status !== "VALID" && b.status !== "LEGACY")?.ledger_id ?? null,
                  checked_at: verification.checked_at,
                }
              : campaign.ledger_integrity
          }
          campaignId={campaign.proposal_id}
          showAuditLink={false}
        />

        {/* 3. VERIFIKASI RANTAI */}
        <VerificationPanel
          verification={verification}
          error={verifyError}
          verifying={verifying}
          disabled={ledger.length === 0}
          onVerify={runVerification}
        />

        {/* 4. TABEL MUTASI */}
        <section className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-neutral-900">
                Mutasi Kas ({ledger.length} blok)
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Klik ikon mata untuk melihat isi blok dan hash lengkapnya
              </p>
            </div>
            <div className="flex items-center bg-neutral-100 p-1 rounded-xl text-xs self-start sm:self-auto">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  aria-pressed={filter === f.value}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                    filter === f.value
                      ? "bg-white text-neutral-900 shadow-xs font-semibold"
                      : "text-neutral-500 hover:text-neutral-800"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {rows.length === 0 ? (
            <p className="text-sm text-neutral-500 text-center py-14">
              {ledger.length === 0
                ? "Belum ada mutasi kas untuk kampanye ini."
                : "Tidak ada mutasi pada filter ini."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-50/80 text-neutral-600 border-b border-neutral-200 font-semibold uppercase text-[11px] tracking-wider">
                    <th className="py-3.5 px-4">No. Blok</th>
                    <th className="py-3.5 px-4">Waktu (WIB)</th>
                    <th className="py-3.5 px-4">Jenis & Uraian Mutasi</th>
                    <th className="py-3.5 px-4 text-right">Nominal</th>
                    <th className="py-3.5 px-4 text-center">Bukti</th>
                    <th className="py-3.5 px-4">Jejak Hash</th>
                    <th className="py-3.5 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {rows.map((e) => {
                    const inflowRow = isInflow(e);
                    const result = blockResult.get(e.ledger_id);
                    return (
                      <tr key={e.ledger_id} className="transition-colors hover:bg-neutral-50/80">
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center px-2 py-1 rounded font-mono text-[11px] font-bold bg-neutral-100 text-neutral-800">
                            #{blockNo(e)}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-neutral-600 whitespace-nowrap">
                          {formatDateTimeWIB(e.timestamp)}
                        </td>
                        <td className="py-4 px-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              {inflowRow ? (
                                <span className="inline-flex items-center gap-1 bg-green-100 text-green-800 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                                  <TrendingUp className="w-3 h-3" />
                                  Kas Masuk
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                                  <TrendingDown className="w-3 h-3" />
                                  Kas Keluar
                                </span>
                              )}
                              {inflowRow && e.payment_method && (
                                <span className="text-[11px] text-neutral-400">• {e.payment_method}</span>
                              )}
                            </div>
                            <p className="font-medium text-neutral-900 text-xs line-clamp-1">{ledgerTitle(e)}</p>
                            {inflowRow && e.donor_message && (
                              <p className="text-[11px] text-neutral-500 italic line-clamp-1">“{e.donor_message}”</p>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-right font-mono font-bold whitespace-nowrap">
                          {inflowRow ? (
                            <span className="text-green-600">+{formatRupiah(e.amount)}</span>
                          ) : (
                            <span className="text-neutral-900">-{formatRupiah(e.amount)}</span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-center whitespace-nowrap">
                          {e.receipt_photo_url ? (
                            <button
                              type="button"
                              onClick={() => setSelectedReceipt(e)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-300 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                            >
                              <Receipt className="w-3.5 h-3.5 text-neutral-600" />
                              <span>Lihat Nota</span>
                            </button>
                          ) : (
                            <span className="text-neutral-400 text-xs font-mono">
                              {inflowRow ? "[Resi Sistem]" : "-"}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 font-mono text-[11px] whitespace-nowrap">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1 text-neutral-400">
                              <span className="text-[10px]">Prev:</span>
                              <span className="text-neutral-600 bg-neutral-100 px-1 rounded">
                                {shortHash(e.previous_hash, 8)}
                              </span>
                              <span className="text-[10px] text-neutral-400">
                                {prevBlockOf.get(e.ledger_id)
                                  ? `↳ #${String(prevBlockOf.get(e.ledger_id)).padStart(3, "0")}`
                                  : "↳ awal"}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 font-bold">
                              <LinkIcon className="w-3 h-3 text-emerald-600 rotate-45" />
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {shortHash(e.current_hash, 8)}
                              </span>
                            </div>
                            {result && <StatusBadge status={result.status} title={result.reason} />}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => openBlock(e)}
                            className="p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
                            title="Inspeksi detail blok"
                            aria-label={`Inspeksi blok ${blockNo(e)}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 5. CATATAN METODOLOGI */}
        <section className="bg-white rounded-2xl p-6 border border-neutral-200 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-neutral-900 font-bold text-sm">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>Prinsip Transparansi PeduliMasjid</span>
          </div>
          <p className="text-xs text-neutral-600 leading-relaxed max-w-4xl">
            Setiap kampanye memiliki rantai hash sendiri: nilai &quot;Prev&quot; sebuah blok adalah
            hash blok sebelumnya pada kampanye yang sama (blok pertama menunjuk nilai awal 000…0).
            Nomor blok adalah nomor urut transaksi di seluruh platform, sehingga bisa melompat.
            Verifikasi dijalankan otomatis setiap halaman ini dibuka: bila nominal, waktu, atau nota
            diubah, hash blok tidak lagi cocok; bila hash ikut dihitung ulang atau blok dihapus,
            tautan ke blok sebelum/sesudahnya putus, dan kampanye diberi tanda red flag. Kontak
            donatur tidak ditampilkan untuk menjaga privasi.
          </p>
        </section>
      </div>

      {/* MODAL INSPEKSI BLOK */}
      {selectedBlock && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Inspeksi blok ${blockNo(selectedBlock)}`}
          onClick={() => setSelectedBlock(null)}
        >
          <div
            className="bg-neutral-900 text-white w-full max-w-2xl rounded-2xl border border-neutral-700 shadow-2xl overflow-hidden"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="p-5 border-b border-neutral-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-emerald-400">
                  <Database className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-neutral-100">
                    Inspeksi Blok #{blockNo(selectedBlock)}
                  </h3>
                  <p className="text-[11px] text-neutral-400">Data blok seperti tersimpan di buku kas</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBlock(null)}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs max-h-[70vh] overflow-y-auto">
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
                  1. Data Blok
                </span>
                <pre className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 font-mono text-xs text-emerald-400 overflow-x-auto leading-relaxed">
                  {JSON.stringify(
                    {
                      block_id: selectedBlock.ledger_id,
                      timestamp_utc: selectedBlock.timestamp,
                      proposal_id: selectedBlock.proposal_id,
                      transaction_type: selectedBlock.transaction_type,
                      amount: selectedBlock.amount,
                      donor_name: selectedBlock.donor_name,
                      payment_method: selectedBlock.payment_method,
                      receipt_hash: selectedBlock.receipt_hash,
                      previous_hash: selectedBlock.previous_hash,
                      hash_version: selectedBlock.hash_version,
                    },
                    null,
                    2
                  )}
                </pre>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
                  2. Rumus Hash
                </span>
                <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800 font-mono text-neutral-300 text-[11px] leading-relaxed break-all">
                  <code>
                    current_hash = SHA-256(&quot;v2|block_id|waktu_utc|proposal_id|transaction_type|amount|receipt_hash|previous_hash&quot;)
                  </code>
                </div>
                <LocalCheckView check={localCheck} />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                    3. Hash Blok (64 karakter hex)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedBlock.current_hash)}
                    className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400 hover:underline cursor-pointer"
                  >
                    {copiedHash ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Hash Disalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Salin Hash</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="bg-neutral-950 p-3.5 rounded-xl border border-neutral-800 font-mono text-[11px] text-emerald-400 break-all select-all">
                  {selectedBlock.current_hash}
                </div>
              </div>

              {selectedResult && (
                <div className="space-y-2">
                  <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
                    4. Hasil Verifikasi Rantai
                  </span>
                  <div className="bg-neutral-950 p-3.5 rounded-xl border border-neutral-800 space-y-1.5">
                    <StatusBadge status={selectedResult.status} />
                    <p className="text-[11px] text-neutral-300">{selectedResult.reason}</p>
                  </div>
                </div>
              )}

              <div className="bg-emerald-950/40 border border-emerald-800/80 rounded-xl p-4 text-emerald-300 space-y-1">
                <span className="font-bold text-xs block">Catatan:</span>
                <p className="text-[11px] text-emerald-200/90 leading-relaxed">
                  Mengubah nominal atau bukti pada blok ini akan menghasilkan hash yang berbeda dan
                  memutus keterhubungan dengan blok-blok sesudahnya.
                </p>
              </div>
            </div>

            <div className="p-4 border-t border-neutral-800 bg-neutral-950/60 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedBlock(null)}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NOTA BELANJA */}
      {selectedReceipt?.receipt_photo_url && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Nota blok ${blockNo(selectedReceipt)}`}
          onClick={() => setSelectedReceipt(null)}
        >
          <div
            className="bg-white text-neutral-900 w-full max-w-lg rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="p-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-neutral-700" />
                <h3 className="font-bold text-sm text-neutral-900">
                  Nota Belanja — Blok #{blockNo(selectedReceipt)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                aria-label="Tutup"
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="relative aspect-3/4 w-full rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100">
                <Image
                  src={selectedReceipt.receipt_photo_url}
                  alt="Foto nota belanja"
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 100vw, 512px"
                  className="object-contain"
                />
              </div>
              <div className="bg-neutral-50 rounded-xl p-3.5 border border-neutral-200 space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-neutral-500">Uraian:</span>
                  <span className="font-semibold text-neutral-900 text-right">{ledgerTitle(selectedReceipt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Nominal:</span>
                  <span className="font-bold text-neutral-900">{formatRupiah(selectedReceipt.amount)}</span>
                </div>
                {selectedReceipt.receipt_hash && (
                  <div className="space-y-1 pt-1 border-t border-neutral-200">
                    <span className="text-[10px] text-neutral-400 block font-mono">SHA-256 berkas nota:</span>
                    <code className="text-[10px] font-mono text-neutral-700 break-all bg-white p-1 rounded border border-neutral-200 block">
                      {selectedReceipt.receipt_hash}
                    </code>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  icon,
  iconClass,
  value,
  valueClass = "text-neutral-900",
  note,
}: {
  label: string;
  icon: React.ReactNode;
  iconClass: string;
  value: string;
  valueClass?: string;
  note: string;
}) {
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-neutral-200 shadow-xs space-y-2">
      <div className="flex items-center justify-between text-neutral-500">
        <span className="text-xs font-semibold uppercase tracking-wider">{label}</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconClass}`}>{icon}</div>
      </div>
      <div className="space-y-0.5">
        <span className={`text-2xl sm:text-3xl font-extrabold tracking-tight block ${valueClass}`}>{value}</span>
        <p className="text-[11px] text-neutral-500">{note}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status, title }: { status: BlockVerificationStatus; title?: string }) {
  const b = STATUS_BADGE[status];
  return (
    <span
      title={title}
      className={`inline-block font-sans text-[10px] font-semibold px-1.5 py-0.5 rounded border ${b.className}`}
    >
      {b.label}
    </span>
  );
}

function VerificationPanel({
  verification,
  error,
  verifying,
  disabled,
  onVerify,
}: {
  verification: LedgerVerification | null;
  error: string | null;
  verifying: boolean;
  disabled: boolean;
  onVerify: () => void;
}) {
  const state = !verification
    ? "idle"
    : !verification.is_valid
      ? "broken"
      : verification.legacy_blocks > 0
        ? "partial"
        : "valid";
  const look = {
    idle: { box: "border-neutral-200 bg-white", icon: "text-neutral-500", Icon: ShieldQuestion },
    broken: { box: "border-red-200 bg-red-50", icon: "text-red-600", Icon: ShieldAlert },
    partial: { box: "border-amber-200 bg-amber-50", icon: "text-amber-600", Icon: ShieldCheck },
    valid: { box: "border-emerald-200 bg-emerald-50", icon: "text-emerald-600", Icon: ShieldCheck },
  }[state];
  const problems = verification
    ? verification.total_blocks - verification.verified_blocks - verification.legacy_blocks
    : 0;

  return (
    <section
      className={`rounded-2xl p-5 sm:p-6 border shadow-xs flex flex-col sm:flex-row sm:items-center gap-4 ${look.box}`}
    >
      <look.Icon className={`w-8 h-8 shrink-0 ${look.icon}`} />
      <div className="flex-1 space-y-1" aria-live="polite">
        <h2 className="text-sm font-bold text-neutral-900">
          {!verification
            ? "Verifikasi Integritas Rantai"
            : verification.is_valid
              ? "Rantai kas utuh"
              : "Rantai kas tidak utuh"}
        </h2>
        <p className="text-xs text-neutral-600 leading-relaxed">
          {verification
            ? verification.message
            : "Hitung ulang hash setiap blok kampanye ini dan periksa tautannya ke blok sebelum dan sesudahnya."}
        </p>
        {verification && (
          <p className="text-[11px] text-neutral-500">
            {verification.verified_blocks} cocok · {verification.legacy_blocks} blok lama · {problems}{" "}
            bermasalah · diperiksa {formatDateTimeWIB(verification.checked_at)}
          </p>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
      <button
        type="button"
        onClick={onVerify}
        disabled={verifying || disabled}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
      >
        {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
        {verifying ? "Memverifikasi..." : verification ? "Verifikasi Ulang" : "Jalankan Verifikasi"}
      </button>
    </section>
  );
}

function LocalCheckView({ check }: { check: LocalCheck | null }) {
  if (!check) {
    return <p className="text-[11px] text-neutral-400">Menghitung ulang hash di browser Anda...</p>;
  }
  if (check.kind === "legacy") {
    return (
      <p className="text-[11px] text-amber-300/90 leading-relaxed">
        Blok lama: waktu yang di-hash tidak tersimpan, jadi hash blok ini tidak dapat dihitung ulang.
        Tautan rantainya tetap diperiksa oleh verifikasi rantai.
      </p>
    );
  }
  if (check.kind === "unsupported") {
    return (
      <p className="text-[11px] text-neutral-400">
        Hash tidak dapat dihitung ulang di browser ini (Web Crypto tidak tersedia atau format waktu blok tidak dikenali).
      </p>
    );
  }
  return (
    <div className="space-y-1.5">
      <span className="text-[10px] text-neutral-400 block">
        Dihitung ulang di browser Anda dari data blok di atas:
      </span>
      <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800 font-mono text-[10px] text-neutral-400 break-all">
        {check.payload}
      </div>
      <div
        className={`p-3 rounded-xl border font-mono text-[10px] break-all ${
          check.match
            ? "bg-emerald-950/40 border-emerald-800/80 text-emerald-300"
            : "bg-red-950/40 border-red-800/80 text-red-300"
        }`}
      >
        <span className="font-sans font-semibold block mb-1">
          {check.match ? "Cocok dengan hash tersimpan" : "TIDAK cocok dengan hash tersimpan"}
        </span>
        {check.hash}
      </div>
    </div>
  );
}
