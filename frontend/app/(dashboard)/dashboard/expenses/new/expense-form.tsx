"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, ImageUp } from "lucide-react";
import type { TransactionLedger } from "@/lib/data";
import { formatRupiah, sha256Hex } from "@/lib/campaign-ui";
import Breadcrumb from "@/components/breadcrumb";
import { jakarta } from "@/lib/fonts";
import { createWithdrawalAction } from "./action";

export type ExpenseCampaignOption = {
  id: number;
  title: string;
  /** true bila penggalangan sudah selesai; kasnya tetap bisa dicairkan. */
  ended: boolean;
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
  "w-full rounded border border-neutral-300 bg-white px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30";
const primaryClass =
  "rounded bg-hijau px-5 py-3 font-semibold text-white hover:bg-papan-tepi disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600";
const secondaryClass = "rounded border border-neutral-300 bg-white px-5 py-3 font-semibold text-neutral-800 hover:bg-neutral-50";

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

  const crumbs = (
    <Breadcrumb items={[{ href: "/dashboard", label: "Dashboard" }]} current="Catat pencairan" />
  );

  if (campaigns.length === 0) {
    return (
      <div className={`${jakarta.className} mx-auto max-w-3xl space-y-4`}>
        {crumbs}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">Belum ada kas untuk dicairkan</h1>
        <p className="text-neutral-700">
          Pencairan hanya bisa dicatat untuk kampanye yang sudah lolos verifikasi foto dan menerima donasi.
        </p>
        <Link href="/dashboard/campaigns/new" className={`${primaryClass} inline-block`}>
          Ajukan renovasi
        </Link>
      </div>
    );
  }

  if (result) {
    const { entry, localHash } = result;
    const receiptMatches = localHash !== null && localHash === entry.receipt_hash;
    const block = `#${String(entry.ledger_id).padStart(3, "0")}`;
    return (
      <div className={`${jakarta.className} mx-auto max-w-3xl space-y-6`}>
        {crumbs}
        <div className="rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 aria-hidden className="mt-1 h-7 w-7 shrink-0 text-hijau" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-neutral-900">
                Pencairan {formatRupiah(entry.amount)} tercatat di blok {block}
              </h1>
              <p className="mt-2 text-neutral-700">{entry.donor_message}</p>
            </div>
          </div>

          <dl className="mt-6 space-y-3 rounded bg-neutral-50 p-4 font-mono text-sm text-neutral-800">
            <HashRow label="Hash file nota" value={entry.receipt_hash ?? "-"} />
            <HashRow label="Hash blok sebelumnya" value={entry.previous_hash} />
            <HashRow label="Hash blok ini" value={entry.current_hash} />
          </dl>

          <p className={`mt-4 text-sm ${receiptMatches ? "text-hijau" : "text-amber-800"}`}>
            {receiptMatches
              ? "Hash nota yang dihitung di browser Anda sama dengan yang disimpan server."
              : "Hash nota tidak bisa dibandingkan di browser ini."}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={`/audit/${entry.proposal_id}`} className={primaryClass}>
              Lihat di buku kas
            </Link>
            <button type="button" onClick={reset} className={secondaryClass}>
              Catat pencairan lain
            </button>
          </div>
        </div>
      </div>
    );
  }

  const remaining = Math.max(0, balance - amount);

  return (
    <div className={`${jakarta.className} mx-auto max-w-6xl space-y-8`}>
      <header className="space-y-3">
        {crumbs}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">Catat pencairan</h1>
        <p className="max-w-2xl text-neutral-700">
          Setiap pencairan wajib disertai foto nota. Setelah disimpan, catatan masuk ke buku kas publik dan tidak bisa
          diubah atau dihapus.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="grid items-start gap-8 lg:grid-cols-[1fr_0.8fr]">
        <div className="min-w-0 space-y-8">
          <section className="space-y-5 rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
            <h2 className="text-lg font-bold text-neutral-900">Rincian belanja</h2>

            <Field
              label="Kampanye"
              htmlFor="campaignSelect"
              hint="Kampanye yang sudah selesai tetap bisa dicairkan selama kasnya masih ada."
            >
              <select
                id="campaignSelect"
                value={campaignId ?? ""}
                onChange={(e) => setCampaignId(Number(e.target.value))}
                className={inputClass}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.ended ? "selesai" : "berjalan"}, sisa {formatRupiah(c.balance)})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Keperluan" htmlFor="titleInput">
              <input
                id="titleInput"
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="40 sak semen dan 2 truk pasir"
                className={inputClass}
              />
            </Field>

            <Field label="Kategori" htmlFor="categorySelect">
              <select
                id="categorySelect"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Nominal"
                htmlFor="amountInput"
                hint={overBalance ? undefined : "Minimal Rp10.000."}
                error={overBalance ? `Melebihi saldo ${formatRupiah(balance)}.` : undefined}
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500">Rp</span>
                  <input
                    id="amountInput"
                    type="text"
                    inputMode="numeric"
                    required
                    aria-invalid={overBalance}
                    value={amountRaw ? Number(amountRaw).toLocaleString("id-ID") : ""}
                    onChange={(e) => setAmountRaw(e.target.value.replace(/\D/g, "").slice(0, 12))}
                    placeholder="0"
                    className={`${inputClass} pl-11 font-semibold tabular-nums ${overBalance ? "border-red-500" : ""}`}
                  />
                </div>
              </Field>

              <Field label="Tanggal nota" htmlFor="dateInput">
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

            <Field label="Toko atau penerima dana" htmlFor="storeInput">
              <input
                id="storeInput"
                type="text"
                required
                maxLength={60}
                value={store}
                onChange={(e) => setStore(e.target.value)}
                placeholder="TB. Sumber Rejeki"
                className={inputClass}
              />
            </Field>

            <Field label="Catatan (opsional)" htmlFor="notesTextarea">
              <textarea
                id="notesTextarea"
                rows={2}
                maxLength={80}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Diskon toko 5%, pembayaran termin 1"
                className={`${inputClass} resize-none`}
              />
            </Field>
          </section>

          <section className="space-y-4 rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Foto nota</h2>
              <p className="mt-1 text-neutral-700">
                Nama toko, tanggal, rincian barang, dan total harus terbaca. JPG atau PNG, maksimal 10 MB.
              </p>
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
              className={`flex cursor-pointer items-center gap-4 rounded border-2 border-dashed p-5 focus:outline-2 focus:outline-hijau/40 ${
                isDragging ? "border-hijau bg-hijau/5" : "border-neutral-300 hover:border-neutral-400"
              }`}
            >
              {previewUrl ? (
                <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded bg-neutral-100">
                  <Image src={previewUrl} alt="" fill unoptimized className="object-cover" />
                </span>
              ) : (
                <ImageUp aria-hidden className="h-8 w-8 shrink-0 text-hijau" />
              )}
              <span className="min-w-0">
                <span className="block truncate font-semibold text-neutral-900">
                  {file ? file.name : "Pilih atau seret foto nota"}
                </span>
                <span className="block text-sm text-neutral-600">
                  {file ? "Klik untuk mengganti foto." : "Dari galeri atau kamera ponsel."}
                </span>
              </span>
            </div>
            {fileError && (
              <p role="alert" className="text-sm text-red-700">
                {fileError}
              </p>
            )}

            {file && (
              <div className="rounded bg-neutral-50 p-4">
                <p className="text-sm font-medium text-neutral-800">Hash SHA-256 foto nota, dihitung di browser Anda</p>
                <p className="mt-1 select-all break-all font-mono text-sm text-neutral-900">{fileHash ?? "Menghitung"}</p>
                <p className="mt-2 text-sm text-neutral-600">
                  Server menghitung ulang hash ini dari file yang diterima. Jika foto nota diganti di kemudian hari,
                  hash berubah dan buku kas menandai blok ini.
                </p>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24">
          <section
            aria-label="Saldo kampanye"
            className="rounded-md border-[6px] border-papan-tepi bg-papan p-6 text-kapur shadow-[0_18px_40px_-24px_rgba(26,51,41,0.9)]"
          >
            <h2 className="text-lg font-bold">Kas {selected?.title ?? "kampanye"}</h2>
            <dl className="mt-5 space-y-3 tabular-nums">
              <div className="flex items-baseline gap-3">
                <dt className="text-kapur/85">Saldo sekarang</dt>
                <span aria-hidden className="flex-1 translate-y-[-4px] border-b border-dotted border-kapur/35" />
                <dd className="font-semibold">{formatRupiah(balance)}</dd>
              </div>
              <div className="flex items-baseline gap-3">
                <dt className="text-kapur/85">Dicairkan sekarang</dt>
                <span aria-hidden className="flex-1 translate-y-[-4px] border-b border-dotted border-kapur/35" />
                <dd className={`font-semibold ${overBalance ? "text-red-300" : ""}`}>
                  {amount > 0 ? `−${formatRupiah(amount)}` : formatRupiah(0)}
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-kapur/30 pt-4">
                <dt className="font-semibold">Sisa setelah ini</dt>
                <dd className="text-2xl font-extrabold text-kapur-kuning">{formatRupiah(remaining)}</dd>
              </div>
            </dl>
          </section>

          <section className="space-y-5 rounded-md border border-neutral-200 bg-white p-6">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                required
                checked={isAgreed}
                onChange={(e) => setIsAgreed(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-hijau"
              />
              <span className="text-neutral-800">
                Belanja ini benar, nota yang diunggah asli dari penjual, dan saya siap mempertanggungjawabkannya kepada
                donatur.
              </span>
            </label>

            {error && (
              <p role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                {error}
              </p>
            )}

            <button type="submit" disabled={!canSubmit} aria-busy={submitting} className={`${primaryClass} w-full`}>
              {submitting ? "Menyimpan ke buku kas" : "Simpan pencairan"}
            </button>

            <p className="text-sm text-neutral-600">
              Blok baru dihitung dari nomor blok, waktu, kampanye, nominal, hash nota, dan hash blok sebelumnya.
            </p>
          </section>
        </aside>
      </form>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block font-medium text-neutral-900">
        {label}
      </label>
      <div className="mt-2">{children}</div>
      {error ? (
        <p className="mt-2 text-sm text-red-700">{error}</p>
      ) : (
        hint && <p className="mt-2 text-sm text-neutral-600">{hint}</p>
      )}
    </div>
  );
}

function HashRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-sans text-neutral-600">{label}</dt>
      <dd className="break-all">{value}</dd>
    </div>
  );
}
