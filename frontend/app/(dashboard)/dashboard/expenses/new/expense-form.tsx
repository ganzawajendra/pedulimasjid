"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Receipt,
  Camera,
  UploadCloud,
  Lock,
  Wallet,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Info,
  Check,
  Database,
  Hash,
  ExternalLink,
} from "lucide-react";
import type { TransactionLedger } from "@/lib/data";
import { formatRupiah, sha256Hex } from "@/lib/campaign-ui";
import { createWithdrawalAction } from "./action";

export type ExpenseCampaignOption = {
  id: number;
  title: string;
  mosqueName: string | null;
  balance: number;
};

const MIN_AMOUNT = 10_000;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // batas backend
const ALLOWED_TYPES = ["image/jpeg", "image/png"];

const CATEGORIES = [
  "Material Semen, Pasir, & Pondasi",
  "Material Atap, Kayu, Baja Ringan, & Plafon",
  "Cat, Kuas, & Finishing Dinding",
  "Instalasi Listrik & Pipa Air Wudhu",
  "Upah Tenaga Kerja / Tukang Bangunan",
  "Biaya Operasional Mendesak / Lainnya",
];

const inputClass =
  "w-full px-4 py-2.5 bg-neutral-50 border border-neutral-300 rounded-xl text-xs sm:text-sm text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:border-neutral-900 focus:bg-white transition-colors";

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Uraian yang disimpan di blok (maks. 300 karakter di backend). */
function buildDescription(category: string, title: string, store: string, date: string, notes: string) {
  const [y, m, d] = date.split("-");
  const parts = [`${title.trim()} — ${store.trim()}`, `nota ${d}/${m}/${y}`, category];
  if (notes.trim()) parts.push(notes.trim());
  return parts.join(" · ").slice(0, 300);
}

export default function ExpenseForm({
  campaigns,
  initialCampaignId,
}: {
  campaigns: ExpenseCampaignOption[];
  initialCampaignId: number | null;
}) {
  const [campaignId, setCampaignId] = useState<number | null>(initialCampaignId);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [amountRaw, setAmountRaw] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(todayISO);
  const [store, setStore] = useState("");
  const [notes, setNotes] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileHash, setFileHash] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isAgreed, setIsAgreed] = useState(false);
  const [submitting, startSubmit] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ entry: TransactionLedger; localHash: string | null } | null>(null);

  // Lepas object URL pratinjau saat diganti / komponen dilepas
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selected = campaigns.find((c) => c.id === campaignId) ?? null;
  const balance = selected?.balance ?? 0;
  const amount = Number(amountRaw) || 0;
  const overBalance = amount > balance;
  const amountValid = amount >= MIN_AMOUNT && !overBalance;

  const handleFile = async (f: File) => {
    setFileError(null);
    if (!ALLOWED_TYPES.includes(f.type)) {
      setFileError("Hanya foto JPG atau PNG yang didukung.");
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      setFileError("Ukuran foto melebihi 10 MB.");
      return;
    }
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setFileHash(null);
    setFileHash(await sha256Hex(await f.arrayBuffer()));
  };

  const canSubmit =
    !!selected && title.trim().length >= 3 && store.trim() && amountValid && !!file && isAgreed && !submitting;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !selected || !file) return;
    setError(null);
    const fd = new FormData();
    fd.set("description", buildDescription(category, title, store, purchaseDate, notes));
    fd.set("amount", String(amount));
    fd.set("receipt", file);
    const localHash = fileHash;
    startSubmit(async () => {
      const res = await createWithdrawalAction(selected.id, fd);
      if (res.ok) {
        setResult({ entry: res.entry, localHash });
        window.scrollTo({ top: 0 });
      } else setError(res.message);
    });
  };

  const reset = () => {
    setResult(null);
    setTitle("");
    setAmountRaw("");
    setStore("");
    setNotes("");
    setFile(null);
    setPreviewUrl(null);
    setFileHash(null);
    setIsAgreed(false);
  };

  if (campaigns.length === 0) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded p-8 border border-neutral-200 shadow-xs space-y-3 text-center">
        <Wallet className="w-8 h-8 text-neutral-400 mx-auto" />
        <h1 className="text-lg font-bold text-neutral-900">Belum ada kas yang bisa dicairkan</h1>
        <p className="text-sm text-neutral-600">
          Pencairan kas hanya tersedia untuk kampanye yang sudah lolos verifikasi AI dan menerima donasi.
        </p>
        <Link
          href="/dashboard/campaigns/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-neutral-900 text-white text-xs font-semibold"
        >
          Ajukan Kampanye
        </Link>
      </div>
    );
  }

  if (result) {
    const { entry, localHash } = result;
    const receiptMatches = localHash !== null && localHash === entry.receipt_hash;
    return (
      <div className="max-w-3xl mx-auto bg-white rounded p-6 sm:p-8 border border-neutral-200 shadow-xs space-y-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-extrabold text-neutral-900">
              Pencairan {formatRupiah(entry.amount)} terkunci di Blok #{String(entry.ledger_id).padStart(3, "0")}
            </h1>
            <p className="text-sm text-neutral-600">{entry.donor_message}</p>
          </div>
        </div>

        <dl className="bg-neutral-950 text-white rounded-lg p-4 space-y-3 font-mono text-[11px]">
          <HashRow label="Receipt hash (r_N, SHA-256 file nota)" value={entry.receipt_hash ?? "-"} />
          <HashRow label="Previous hash (H_N-1)" value={entry.previous_hash} />
          <HashRow label="Current hash (H_N)" value={entry.current_hash} />
        </dl>

        <p
          className={`text-xs flex items-start gap-2 ${receiptMatches ? "text-emerald-700" : "text-amber-700"}`}
        >
          {receiptMatches ? (
            <Check className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          {receiptMatches
            ? "Hash nota yang dihitung di browser Anda sama dengan yang dikunci server."
            : "Hash nota tidak dapat dibandingkan di browser ini."}
        </p>

        <div className="flex flex-wrap gap-3">
          <Link
            href={`/audit/${entry.proposal_id}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <ExternalLink className="w-4 h-4" />
            Lihat di Halaman Audit
          </Link>
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2.5 rounded border border-neutral-300 text-neutral-800 text-xs font-semibold hover:bg-neutral-50 cursor-pointer"
          >
            Catat Pencairan Lain
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* 1. HEADER & SALDO */}
      <section className="bg-white rounded p-6 sm:p-8 border border-neutral-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-neutral-900 tracking-tight">
            Pencairan Kas & Pelaporan Nota Belanja
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-2xl">
            Catat setiap dana yang dicairkan beserta foto nota aslinya. Foto nota di-hash (SHA-256) dan
            dikunci ke rantai buku kas, lalu langsung tampil di halaman audit publik.
          </p>
        </div>
        <div className="bg-white border-l-2 border-black p-4 sm:p-5 flex items-center gap-4 shrink-0 shadow-xs">
          <Wallet className="w-6 h-6 text-emerald-700" />
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block">
              Saldo Kas Kampanye
            </span>
            <span className="text-lg sm:text-xl font-extrabold text-emerald-700 tracking-tight block">
              {formatRupiah(balance)}
            </span>
            <p className="text-xs text-emerald-700 font-medium">Donasi masuk dikurangi pencairan</p>
          </div>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* KOLOM KIRI */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded p-6 sm:p-7 border border-neutral-200 shadow-xs space-y-5">
            <div className="flex items-center gap-2 text-neutral-900 font-bold text-base border-b border-neutral-100 pb-3">
              <Receipt className="w-4 h-4 text-emerald-600" />
              <h2>Rincian Alokasi Belanja</h2>
            </div>

            <div className="space-y-4">
              <Field label="Kampanye" htmlFor="campaignSelect" required>
                <select
                  id="campaignSelect"
                  value={campaignId ?? ""}
                  onChange={(e) => setCampaignId(Number(e.target.value))}
                  className={`${inputClass} cursor-pointer`}
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                      {c.mosqueName ? ` — ${c.mosqueName}` : ""} (saldo {formatRupiah(c.balance)})
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Keperluan / Uraian Belanja" htmlFor="titleInput" required>
                <input
                  id="titleInput"
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Pembelian 40 sak semen & 2 truk pasir"
                  className={inputClass}
                />
              </Field>

              <Field label="Kategori Pengeluaran" htmlFor="categorySelect" required>
                <select
                  id="categorySelect"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label htmlFor="amountInput" className="block text-xs font-semibold text-neutral-800">
                      Nominal Dicairkan <span className="text-red-500">*</span>
                    </label>
                    {overBalance && <span className="text-[11px] font-bold text-red-600">Melebihi saldo</span>}
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-xs text-neutral-500">
                      Rp
                    </span>
                    <input
                      id="amountInput"
                      type="text"
                      inputMode="numeric"
                      required
                      value={amountRaw ? Number(amountRaw).toLocaleString("id-ID") : ""}
                      onChange={(e) => setAmountRaw(e.target.value.replace(/\D/g, "").slice(0, 12))}
                      placeholder="0"
                      className={`${inputClass} pl-10 font-bold ${
                        overBalance ? "border-red-400 focus:border-red-500 bg-red-50/30" : ""
                      }`}
                    />
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    Minimal Rp 10.000. Sisa saldo: <strong>{formatRupiah(Math.max(0, balance - amount))}</strong>
                  </p>
                </div>

                <Field label="Tanggal Pembelian / Nota" htmlFor="dateInput" required>
                  <input
                    id="dateInput"
                    type="date"
                    required
                    max={todayISO()}
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className={inputClass}
                  />
                </Field>
              </div>

              <Field label="Nama Toko / Penerima Dana" htmlFor="storeInput" required>
                <input
                  id="storeInput"
                  type="text"
                  required
                  maxLength={60}
                  value={store}
                  onChange={(e) => setStore(e.target.value)}
                  placeholder="Contoh: TB. Sumber Rejeki / Mandor Pak Joko"
                  className={inputClass}
                />
              </Field>

              <Field label="Catatan Tambahan (opsional)" htmlFor="notesTextarea">
                <textarea
                  id="notesTextarea"
                  rows={2}
                  maxLength={80}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: diskon toko 5%, pembayaran termin 1"
                  className={`${inputClass} resize-none`}
                />
              </Field>
            </div>
          </div>

          {/* NOTA */}
          <div className="bg-white rounded p-6 sm:p-7 border border-neutral-200 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2 text-neutral-900 font-bold text-base">
                <Camera className="w-4 h-4 text-emerald-600" />
                <h2>Foto Nota / Kuitansi Asli</h2>
              </div>
              <span className="text-[11px] text-red-600 font-semibold">* Wajib</span>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/png, image/jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />

            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFile(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-3 ${
                isDragging
                  ? "border-emerald-500 bg-emerald-50/50"
                  : "border-neutral-300 hover:border-neutral-400 bg-neutral-50/40 hover:bg-neutral-50"
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-white border border-neutral-200 shadow-xs flex items-center justify-center">
                <UploadCloud className="w-6 h-6 text-emerald-600" />
              </div>
              <div className="space-y-1 max-w-sm">
                <p className="font-bold text-xs sm:text-sm text-neutral-900">
                  {file ? file.name : "Seret atau klik untuk mengunggah foto nota"}
                </p>
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  JPG atau PNG, maks. 10 MB. Pastikan nama toko, tanggal, rincian barang, dan total terlihat jelas.
                </p>
              </div>
              {file && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full">
                  <Check className="w-3.5 h-3.5" />
                  Nota siap dikunci (klik untuk mengganti)
                </span>
              )}
            </div>
            {fileError && <p className="text-xs text-red-600">{fileError}</p>}

            {file && (
              <div className="bg-neutral-950 text-white p-4 rounded-lg border border-neutral-800 space-y-2">
                <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xs">
                  <Hash className="w-4 h-4" />
                  <span>SHA-256 file nota (r_N), dihitung di browser Anda</span>
                </div>
                <div className="font-mono text-[11px] text-emerald-400 break-all bg-neutral-900 p-2.5 rounded-xl border border-neutral-800 select-all">
                  {fileHash ?? "Menghitung..."}
                </div>
                <p className="text-[10px] text-neutral-400 leading-relaxed">
                  Server menghitung ulang nilai ini dari file yang diterima. Bila foto nota diganti di kemudian
                  hari, hash-nya berubah dan verifikasi audit menandai blok ini.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* KOLOM KANAN */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
          <div className="bg-neutral-900 text-white rounded p-6 border border-neutral-700 shadow-sm space-y-5">
            <div className="flex items-center gap-2 border-b border-neutral-800 pb-3">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-white">Pratinjau Blok Kas Keluar</h3>
                <p className="text-[10px] text-neutral-400">Nomor blok dan hash ditetapkan server saat disimpan</p>
              </div>
            </div>

            {previewUrl ? (
              <div className="relative aspect-4/3 w-full rounded-lg overflow-hidden border border-neutral-700 bg-neutral-950">
                <Image src={previewUrl} alt="Pratinjau foto nota" fill unoptimized className="object-contain p-2" />
              </div>
            ) : (
              <div className="p-8 text-center bg-neutral-950 rounded-2xl border border-neutral-800 text-neutral-500 text-xs">
                Unggah foto nota untuk melihat pratinjau
              </div>
            )}

            <div className="bg-neutral-950 p-3.5 rounded-lg border border-neutral-800 space-y-1.5 text-xs">
              <span className="text-[11px] text-neutral-400 block font-medium">Rumus penguncian blok:</span>
              <code className="text-[10px] font-mono text-emerald-400 block leading-relaxed break-all">
                H_N = SHA-256(&quot;v2|i_N|t_N|p_N|EXPENSE|a_N|r_N|H_N-1&quot;)
              </code>
              <p className="text-[10px] text-neutral-500">
                i = nomor blok, t = waktu UTC, p = id kampanye, a = nominal, r = hash file nota.
              </p>
            </div>
          </div>

          <div className="bg-white rounded p-6 border border-neutral-200 shadow-xs space-y-5">
            <label className="flex items-start gap-3 cursor-pointer select-none group">
              <input
                type="checkbox"
                required
                checked={isAgreed}
                onChange={(e) => setIsAgreed(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-neutral-300 accent-neutral-900 cursor-pointer"
              />
              <span className="text-xs text-neutral-700 leading-relaxed group-hover:text-neutral-900">
                Saya menyatakan transaksi belanja ini benar, nota yang diunggah asli dari penyedia barang/jasa, dan
                siap dipertanggungjawabkan kepada para donatur secara terbuka.
              </span>
            </label>

            {error && (
              <p className="text-xs text-red-600 flex items-start gap-1.5" role="alert">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className={`w-full py-3.5 px-5 rounded font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                canSubmit
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-md"
                  : "bg-neutral-200 text-neutral-400 border border-neutral-300 cursor-not-allowed"
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengunci blok ke rantai hash...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Kunci Transaksi &amp; Simpan Kas Keluar</span>
                </>
              )}
            </button>

            <p className="text-[11px] text-neutral-500 leading-relaxed flex items-start gap-1.5 pt-1 border-t border-neutral-100">
              <Info className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
              <span>
                Blok yang sudah dikunci tidak dapat diubah atau dihapus. Setiap pencairan langsung terlihat publik
                di halaman audit kampanye.
              </span>
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-neutral-800">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function HashRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <dt className="text-neutral-400 font-sans">{label}</dt>
      <dd className="text-emerald-400 break-all">{value}</dd>
    </div>
  );
}
