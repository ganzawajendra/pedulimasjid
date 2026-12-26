"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { Check, Copy, Loader2, X } from "lucide-react";
import type { BlockVerificationStatus, Campaign, LedgerVerification, PublicLedgerEntry } from "@/lib/data";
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
import Breadcrumb from "@/components/breadcrumb";
import KasBoard from "@/components/kas-board";
import RedFlagBanner from "@/components/red-flag-banner";
import { jakarta } from "@/lib/fonts";

type Filter = "all" | "in" | "out";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "in", label: "Masuk" },
  { value: "out", label: "Keluar" },
];

const blockNo = (e: PublicLedgerEntry) => String(e.ledger_id).padStart(3, "0");

const STATUS_BADGE: Record<BlockVerificationStatus, { label: string; className: string }> = {
  VALID: { label: "Cocok", className: "bg-hijau/10 text-hijau" },
  LEGACY: { label: "Blok lama", className: "bg-amber-100 text-amber-900" },
  HASH_MISMATCH: { label: "Isi berubah", className: "bg-red-100 text-red-800" },
  PREV_LINK_BROKEN: { label: "Tautan putus", className: "bg-red-100 text-red-800" },
  NEXT_LINK_BROKEN: { label: "Hash diganti", className: "bg-red-100 text-red-800" },
  RECEIPT_MISMATCH: { label: "Nota diganti", className: "bg-red-100 text-red-800" },
  RECEIPT_MISSING: { label: "Nota hilang", className: "bg-red-100 text-red-800" },
};

const isProblem = (s: BlockVerificationStatus) => s !== "VALID" && s !== "LEGACY";

/** Hasil hitung ulang hash di browser pengunjung, tanpa bergantung pada server. */
type LocalCheck =
  { kind: "legacy" } | { kind: "unsupported" } | { kind: "done"; payload: string; hash: string; match: boolean };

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
  const [today] = useState(() =>
    new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date()),
  );

  const id = campaign.proposal_id;
  // Blok sebelumnya di rantai kampanye ini (ledger urut terlama -> terbaru)
  const prevBlockOf = new Map(ledger.map((e, i) => [e.ledger_id, i > 0 ? ledger[i - 1].ledger_id : null]));

  const blockResult = new Map(verification?.blocks.map((b) => [b.ledger_id, b]) ?? []);
  const selectedResult = selectedBlock ? blockResult.get(selectedBlock.ledger_id) : undefined;
  const brokenBlocks = verification?.blocks.filter((b) => isProblem(b.status)) ?? [];

  const runVerification = () => {
    setVerifyError(null);
    startVerify(async () => {
      const res = await verifyLedgerAction(id);
      if (res.ok) setVerification(res.data);
      else setVerifyError(res.error);
    });
  };

  const openBlock = async (e: PublicLedgerEntry) => {
    setSelectedBlock(e);
    setCopiedHash(false);
    setLocalCheck(null);
    if (e.hash_version !== 2 && e.hash_version !== 3) return setLocalCheck({ kind: "legacy" });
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

  const { inflow, outflow } = ledgerSummary(ledger);

  // Terbaru di atas; backend mengirim urut terlama -> terbaru
  const rows = [...ledger]
    .reverse()
    .filter((e) => (filter === "all" ? true : filter === "in" ? isInflow(e) : !isInflow(e)));

  const mosque = campaign.mosque;

  const copyHash = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    });
  };

  const boardStatus = !verification
    ? {
        ok: campaign.ledger_integrity?.is_valid !== false,
        text: "Pemeriksaan ulang belum berhasil dijalankan. Coba periksa sekarang.",
      }
    : !verification.is_valid
      ? {
          ok: false,
          text: `${brokenBlocks.length} catatan tidak cocok, mulai blok #${String(brokenBlocks[0]?.ledger_id ?? "").padStart(3, "0")}.`,
        }
      : {
          ok: true,
          text:
            verification.legacy_blocks > 0
              ? `Utuh: ${verification.verified_blocks} catatan cocok, ${verification.legacy_blocks} catatan lama tidak bisa dihitung ulang.`
              : `Buku kas utuh: ${verification.verified_blocks} catatan cocok setelah dihitung ulang.`,
        };

  return (
    <div className={`${jakarta.className} min-h-screen`}>
      <section className="bg-kertas px-4 sm:px-6 pt-28 pb-14 sm:pt-32 sm:pb-20">
        <div className="mx-auto max-w-6xl">
          <Breadcrumb
            items={[
              { href: "/", label: "Beranda" },
              { href: "/audit", label: "Audit" },
              { href: `/campaigns/${id}`, label: campaign.title },
            ]}
            current="Buku kas"
          />
          <div className="mt-4 grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-start">
            <div>
              <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight text-neutral-900">
                Buku kas {campaign.title}
              </h1>
              <p className="mt-3 text-lg text-neutral-700">
                {[mosque?.mosque_name, mosque?.city].filter(Boolean).join(", ")}
              </p>
              <p className="mt-5 max-w-lg leading-relaxed text-neutral-700">
                Setiap catatan menyimpan hash catatan sebelumnya di kampanye ini. Saat halaman dibuka, semua hash
                dihitung ulang. Bila nominal, waktu, nama donatur, uraian, atau nota diubah, hasilnya tidak cocok dan catatan itu ditandai.
              </p>
              {verification && !verification.is_valid && (
                <div className="mt-6 max-w-lg">
                  <RedFlagBanner
                    integrity={{
                      is_valid: false,
                      total_blocks: verification.total_blocks,
                      broken_blocks: brokenBlocks.length,
                      first_broken_block: brokenBlocks[0]?.ledger_id ?? null,
                      checked_at: verification.checked_at,
                    }}
                    campaignId={id}
                    showAuditLink={false}
                  />
                </div>
              )}
            </div>

            <KasBoard
              title="Kas kampanye ini"
              date={today}
              inflow={inflow}
              outflow={outflow}
              outflowLabel="Disalurkan untuk renovasi"
              balanceLabel="Saldo kampanye"
              status={boardStatus}
            >
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
                <button
                  type="button"
                  onClick={runVerification}
                  disabled={verifying || ledger.length === 0}
                  className="inline-flex items-center gap-2 rounded bg-kapur px-4 py-2.5 font-semibold text-papan hover:bg-white disabled:opacity-60"
                >
                  {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                  {verifying ? "Memeriksa" : "Periksa ulang sekarang"}
                </button>
                {verification && (
                  <span className="text-sm text-kapur/70">Diperiksa {formatDateTimeWIB(verification.checked_at)}</span>
                )}
              </div>
              {verifyError && <p className="mt-3 text-sm text-red-200">{verifyError}</p>}
            </KasBoard>
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">Mutasi kas</h2>
              <p className="mt-2 text-neutral-600">{ledger.length} catatan, terbaru di atas.</p>
            </div>
            <div className="flex gap-2" role="group" aria-label="Filter jenis mutasi">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter === f.value}
                  onClick={() => setFilter(f.value)}
                  className={`rounded border px-4 py-2.5 text-sm font-semibold ${
                    filter === f.value
                      ? "border-hijau bg-hijau text-white"
                      : "border-neutral-300 bg-white text-neutral-800 hover:border-hijau"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {rows.length === 0 ? (
            <p className="mt-8 text-neutral-600">
              {ledger.length === 0 ? "Belum ada mutasi kas untuk kampanye ini." : "Tidak ada mutasi pada filter ini."}
            </p>
          ) : (
            <>
              {/* Ponsel: daftar bertumpuk; layar lebar: tabel. */}
              <ul className="mt-8 divide-y divide-neutral-200 rounded-md border border-neutral-200 bg-white md:hidden">
                {rows.map((e) => {
                  const masuk = isInflow(e);
                  const result = blockResult.get(e.ledger_id);
                  const prev = prevBlockOf.get(e.ledger_id);
                  return (
                    <li
                      key={e.ledger_id}
                      className={`px-4 py-4 ${result && isProblem(result.status) ? "bg-red-50" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-semibold text-neutral-900 tabular-nums">#{blockNo(e)}</p>
                        <p className={`font-semibold tabular-nums ${masuk ? "text-hijau" : "text-neutral-900"}`}>
                          {masuk ? "+" : "−"}
                          {formatRupiah(e.amount)}
                        </p>
                      </div>
                      <p className="mt-1 text-neutral-900">{ledgerTitle(e)}</p>
                      <p className="mt-1 text-sm text-neutral-500">
                        {formatDateTimeWIB(e.timestamp)}.{" "}
                        {prev ? `Lanjutan blok #${String(prev).padStart(3, "0")}` : "Catatan pertama"}
                      </p>
                      <p className="mt-1 font-mono text-sm text-neutral-700">{shortHash(e.current_hash, 10)}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        {result && (
                          <span
                            title={result.reason}
                            className={`rounded px-2 py-1 text-sm font-semibold ${STATUS_BADGE[result.status].className}`}
                          >
                            {STATUS_BADGE[result.status].label}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => openBlock(e)}
                          className="rounded border border-neutral-300 px-3 py-1.5 text-sm font-semibold text-neutral-800"
                        >
                          Lihat isi blok
                        </button>
                        {e.receipt_photo_url && (
                          <button
                            type="button"
                            onClick={() => setSelectedReceipt(e)}
                            className="text-sm font-semibold text-hijau underline underline-offset-2"
                          >
                            Lihat nota
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-8 hidden overflow-x-auto rounded-md border border-neutral-200 bg-white md:block">
                <table className="w-full min-w-[860px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-neutral-200 text-sm text-neutral-500">
                      <th className="px-5 py-3 font-medium">Blok</th>
                      <th className="px-5 py-3 font-medium">Uraian</th>
                      <th className="px-5 py-3 text-right font-medium">Nominal</th>
                      <th className="px-5 py-3 font-medium">Hash</th>
                      <th className="px-5 py-3 font-medium">Hasil periksa</th>
                      <th className="px-5 py-3">
                        <span className="sr-only">Aksi</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {rows.map((e) => {
                      const masuk = isInflow(e);
                      const result = blockResult.get(e.ledger_id);
                      const prev = prevBlockOf.get(e.ledger_id);
                      const bad = result && isProblem(result.status);
                      return (
                        <tr key={e.ledger_id} className={`align-top ${bad ? "bg-red-50" : ""}`}>
                          <td className="whitespace-nowrap px-5 py-4">
                            <p className="font-semibold text-neutral-900 tabular-nums">#{blockNo(e)}</p>
                            <p className="text-sm text-neutral-500">{formatDateTimeWIB(e.timestamp)}</p>
                          </td>
                          <td className="max-w-xs px-5 py-4">
                            <p className="text-neutral-900 line-clamp-2">{ledgerTitle(e)}</p>
                            {masuk && e.donor_message && (
                              <p className="mt-1 text-sm text-neutral-500 line-clamp-1">
                                &ldquo;{e.donor_message}&rdquo;
                              </p>
                            )}
                            {e.receipt_photo_url && (
                              <button
                                type="button"
                                onClick={() => setSelectedReceipt(e)}
                                className="mt-1 text-sm font-semibold text-hijau underline underline-offset-2"
                              >
                                Lihat nota
                              </button>
                            )}
                          </td>
                          <td
                            className={`whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums ${
                              masuk ? "text-hijau" : "text-neutral-900"
                            }`}
                          >
                            {masuk ? "+" : "−"}
                            {formatRupiah(e.amount)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4">
                            <p className="font-mono text-sm text-neutral-900">{shortHash(e.current_hash, 10)}</p>
                            <p className="text-sm text-neutral-500">
                              {prev ? `Lanjutan blok #${String(prev).padStart(3, "0")}` : "Catatan pertama"}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            {result ? (
                              <span
                                title={result.reason}
                                className={`inline-block whitespace-nowrap rounded px-2 py-1 text-sm font-semibold ${STATUS_BADGE[result.status].className}`}
                              >
                                {STATUS_BADGE[result.status].label}
                              </span>
                            ) : (
                              <span className="text-sm text-neutral-500">Belum diperiksa</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => openBlock(e)}
                              className="rounded border border-neutral-300 px-3 py-1.5 text-sm font-semibold text-neutral-800 hover:border-hijau"
                            >
                              Lihat isi blok
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-neutral-600">
            Nomor blok dihitung di seluruh platform, jadi bisa melompat antarkampanye. Catatan pertama menunjuk nilai
            awal 000…0. Kontak donatur tidak ditampilkan untuk menjaga privasi.
          </p>
        </div>
      </section>

      {selectedBlock && (
        <Modal label={`Isi blok #${blockNo(selectedBlock)}`} onClose={() => setSelectedBlock(null)}>
          <div className="space-y-6">
            <section>
              <h3 className="font-bold text-neutral-900">Data yang tersimpan</h3>
              <pre className="mt-2 whitespace-pre-wrap break-all rounded bg-neutral-50 p-4 font-mono text-sm leading-relaxed text-neutral-800">
                {JSON.stringify(
                  {
                    block_id: selectedBlock.ledger_id,
                    timestamp_utc: selectedBlock.timestamp,
                    proposal_id: selectedBlock.proposal_id,
                    transaction_type: selectedBlock.transaction_type,
                    amount: selectedBlock.amount,
                    donor_name: selectedBlock.donor_name,
                    donor_message: selectedBlock.donor_message,
                    payment_method: selectedBlock.payment_method,
                    receipt_hash: selectedBlock.receipt_hash,
                    previous_hash: selectedBlock.previous_hash,
                    hash_version: selectedBlock.hash_version,
                  },
                  null,
                  2,
                )}
              </pre>
            </section>

            <section>
              <h3 className="font-bold text-neutral-900">Dihitung ulang di browser Anda</h3>
              <p className="mt-1 break-all font-mono text-sm text-neutral-600">
                current_hash =
                {selectedBlock.hash_version === 2
                  ? "SHA-256(\"v2|block_id|waktu_utc|proposal_id|transaction_type|amount|receipt_hash|previous_hash\")"
                  : "SHA-256(\"v3|block_id|waktu_utc|proposal_id|transaction_type|amount|donor_name|payment_method|donor_message|receipt_hash|previous_hash\")"}
              </p>
              <div className="mt-3">
                <LocalCheckView check={localCheck} />
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-bold text-neutral-900">Hash tersimpan</h3>
                <button
                  type="button"
                  onClick={() => copyHash(selectedBlock.current_hash)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-hijau"
                >
                  {copiedHash ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedHash ? "Disalin" : "Salin"}
                </button>
              </div>
              <p className="mt-2 break-all rounded bg-neutral-50 p-3 font-mono text-sm text-neutral-800 select-all">
                {selectedBlock.current_hash}
              </p>
            </section>

            {selectedResult && (
              <section>
                <h3 className="font-bold text-neutral-900">Hasil pemeriksaan rantai</h3>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-neutral-700">
                  <span
                    className={`rounded px-2 py-1 text-sm font-semibold ${STATUS_BADGE[selectedResult.status].className}`}
                  >
                    {STATUS_BADGE[selectedResult.status].label}
                  </span>
                  {selectedResult.reason}
                </p>
              </section>
            )}
          </div>
        </Modal>
      )}

      {selectedReceipt?.receipt_photo_url && (
        <Modal label={`Nota blok #${blockNo(selectedReceipt)}`} onClose={() => setSelectedReceipt(null)}>
          <div className="relative aspect-3/4 w-full overflow-hidden rounded bg-neutral-100">
            <Image
              src={selectedReceipt.receipt_photo_url}
              alt="Foto nota belanja"
              fill
              unoptimized
              sizes="(max-width: 640px) 100vw, 512px"
              className="object-contain"
            />
          </div>
          <dl className="mt-4 space-y-2">
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Uraian</dt>
              <dd className="text-right text-neutral-900">{ledgerTitle(selectedReceipt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Nominal</dt>
              <dd className="font-semibold text-neutral-900 tabular-nums">{formatRupiah(selectedReceipt.amount)}</dd>
            </div>
            {selectedReceipt.receipt_hash && (
              <div>
                <dt className="text-neutral-500">SHA-256 berkas nota</dt>
                <dd className="mt-1 break-all font-mono text-sm text-neutral-700">{selectedReceipt.receipt_hash}</dd>
              </div>
            )}
          </dl>
        </Modal>
      )}
    </div>
  );
}

function Modal({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
    >
      <div
        className={`${jakarta.className} flex max-h-[90vh] w-full min-w-0 max-w-2xl flex-col overflow-hidden rounded-md bg-white`}
        onClick={(ev) => ev.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-neutral-200 px-6 py-4">
          <h2 className="text-lg font-bold text-neutral-900">{label}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-w-0 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

function LocalCheckView({ check }: { check: LocalCheck | null }) {
  if (!check) return <p className="text-sm text-neutral-500">Menghitung ulang hash…</p>;
  if (check.kind === "legacy") {
    return (
      <p className="text-sm leading-relaxed text-amber-900">
        Blok lama: waktu yang di-hash tidak tersimpan, jadi hash blok ini tidak dapat dihitung ulang. Tautan rantainya
        tetap diperiksa.
      </p>
    );
  }
  if (check.kind === "unsupported") {
    return (
      <p className="text-sm text-neutral-600">
        Hash tidak dapat dihitung ulang di browser ini (Web Crypto tidak tersedia atau format waktu blok tidak
        dikenali).
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="break-all rounded bg-neutral-50 p-3 font-mono text-sm text-neutral-600">{check.payload}</p>
      <div className={`rounded p-3 ${check.match ? "bg-hijau/10 text-hijau" : "bg-red-100 text-red-800"}`}>
        <p className="font-semibold">
          {check.match ? "Cocok dengan hash tersimpan" : "Tidak cocok dengan hash tersimpan"}
        </p>
        <p className="mt-1 break-all font-mono text-sm">{check.hash}</p>
      </div>
    </div>
  );
}
