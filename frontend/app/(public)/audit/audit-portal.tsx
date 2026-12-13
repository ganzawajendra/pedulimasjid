"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ShieldAlert, ShieldCheck } from "lucide-react";
import Breadcrumb from "@/components/breadcrumb";
import KasBoard from "@/components/kas-board";
import { formatDateTimeWIB, formatRupiah } from "@/lib/campaign-ui";
import { jakarta } from "@/lib/fonts";

/** Ringkasan buku kas satu kampanye publik (dihitung dari data backend). */
export type DirectoryItem = {
  id: number;
  title: string;
  mosqueName: string;
  location: string;
  /** false = red flag: verifikasi hash chain kampanye ini gagal */
  isValid: boolean;
  brokenBlocks: number;
  inflow: number;
  outflow: number;
  totalBlocks: number;
  /** Penggalangan sudah selesai; buku kas tetap berjalan untuk pencairan. */
  ended: boolean;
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
const blockNo = (id: number) => String(id).padStart(3, "0");

const FILTERS = [
  { value: "all", label: "Semua" },
  { value: "valid", label: "Utuh" },
  { value: "flagged", label: "Ditandai merah" },
] as const;

export default function AuditPortal({
  directory,
  transactions,
}: {
  directory: DirectoryItem[];
  transactions: TrackedTx[];
}) {
  const [lookup, setLookup] = useState("");
  // undefined = belum mencari, null = tidak ditemukan
  const [found, setFound] = useState<TrackedTx | null | undefined>(undefined);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof FILTERS)[number]["value"]>("all");
  const [today] = useState(() =>
    new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date()),
  );

  /** Cari blok dari awalan current_hash (min. 8 karakter) atau nomor blok (#11). */
  const findTx = (text: string): TrackedTx | null => {
    const q = text.trim().toLowerCase().replace(/^#/, "");
    if (/^\d{1,6}$/.test(q)) return transactions.find((t) => t.blockId === Number(q)) ?? null;
    if (q.length < MIN_QUERY) return null;
    return transactions.find((t) => t.hash.toLowerCase().startsWith(q)) ?? null;
  };

  const track = (e: React.FormEvent) => {
    e.preventDefault();
    if (lookup.trim()) setFound(findTx(lookup));
  };

  const q = query.trim().toLowerCase();
  const rows = directory.filter(
    (c) =>
      [c.title, c.mosqueName, c.location].some((t) => t.toLowerCase().includes(q)) &&
      (status === "all" || (status === "valid") === c.isValid),
  );

  const inflow = directory.reduce((sum, c) => sum + c.inflow, 0);
  const outflow = directory.reduce((sum, c) => sum + c.outflow, 0);
  const flagged = directory.filter((c) => !c.isValid).length;
  const latest = transactions.at(-1);

  return (
    <div className={`${jakarta.className} min-h-screen`}>
      <section className="bg-kertas px-4 sm:px-6 pt-28 pb-14 sm:pt-32 sm:pb-20">
        <div className="mx-auto max-w-6xl">
          <Breadcrumb items={[{ href: "/", label: "Beranda" }]} current="Audit" />
        </div>
        <div className="mx-auto mt-4 grid max-w-6xl gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-start">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">Periksa buku kas</h1>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-neutral-700">
              Setiap donasi dan pencairan disimpan berantai: tiap catatan memuat sidik (hash) catatan sebelumnya. Bila
              ada yang diubah diam-diam, rantainya putus dan kampanye itu ditandai merah.
            </p>
          </div>
          <KasBoard
            title="Laporan kas semua kampanye"
            date={today}
            inflow={inflow}
            outflow={outflow}
            outflowLabel="Disalurkan untuk renovasi"
            balanceLabel="Saldo"
            status={
              directory.length === 0
                ? { ok: true, text: "Belum ada kampanye yang bisa diperiksa." }
                : flagged === 0
                  ? { ok: true, text: `Buku kas ${directory.length} kampanye utuh, tidak ada catatan yang diubah.` }
                  : { ok: false, text: `${flagged} dari ${directory.length} kampanye memiliki catatan kas yang diubah.` }
            }
          />
        </div>
      </section>

      <section className="px-4 sm:px-6 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">Lacak donasi Anda</h2>
          <p className="mt-2 max-w-2xl text-neutral-600">
            Masukkan nomor blok atau minimal {MIN_QUERY} karakter awal hash untuk memastikan donasi Anda tercatat.
          </p>
          <form onSubmit={track} className="mt-6 flex max-w-2xl flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">Nomor blok atau hash</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
              <input
                value={lookup}
                onChange={(e) => setLookup(e.target.value)}
                placeholder={latest ? `Contoh: #${blockNo(latest.blockId)} atau ${latest.hash.slice(0, 8)}` : "Nomor blok atau hash"}
                className="w-full rounded border border-neutral-300 bg-white py-3 pl-11 pr-4 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30"
              />
            </label>
            <button type="submit" className="rounded bg-hijau px-6 py-3 font-semibold text-white hover:bg-papan-tepi">
              Lacak
            </button>
          </form>

          <div aria-live="polite">
            {found === null && (
              <p className="mt-5 max-w-2xl rounded border border-neutral-300 bg-white px-4 py-3 text-neutral-700">
                Tidak ditemukan. Periksa lagi nomor blok, atau masukkan minimal {MIN_QUERY} karakter awal hash.
              </p>
            )}
            {found && (
              <div
                className={`mt-5 max-w-2xl rounded-md border bg-white p-5 ${found.campaignValid ? "border-hijau/40" : "border-red-400"}`}
              >
                <p className="flex items-start gap-2 font-bold text-neutral-900">
                  {found.campaignValid ? (
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-hijau" />
                  ) : (
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  )}
                  {found.campaignValid
                    ? `Tercatat di blok #${blockNo(found.blockId)}, buku kas kampanye ini utuh.`
                    : `Tercatat di blok #${blockNo(found.blockId)}, tetapi buku kas kampanye ini ditandai merah.`}
                </p>
                <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-neutral-500">Kampanye</dt>
                    <dd className="text-neutral-900">{found.campaignTitle}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-neutral-500">Nominal</dt>
                    <dd className="font-semibold text-neutral-900 tabular-nums">
                      {found.inflow ? "+" : "−"}
                      {formatRupiah(found.amount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-neutral-500">Uraian</dt>
                    <dd className="text-neutral-900">{found.title}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-neutral-500">Waktu</dt>
                    <dd className="text-neutral-900">{formatDateTimeWIB(found.timestamp)}</dd>
                  </div>
                </dl>
                <p className="mt-4 break-all font-mono text-sm text-neutral-600">{found.hash}</p>
                <Link
                  href={`/audit/${found.campaignId}`}
                  className="mt-4 inline-block font-semibold text-hijau underline underline-offset-4"
                >
                  Buka buku kas kampanye ini
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-neutral-200 px-4 sm:px-6 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">Buku kas per kampanye</h2>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative max-w-md flex-1">
              <span className="sr-only">Cari kampanye</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari masjid, kota, atau judul"
                className="w-full rounded border border-neutral-300 bg-white py-3 pl-11 pr-4 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30"
              />
            </label>
            <div className="flex gap-2" role="group" aria-label="Filter status buku kas">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={status === f.value}
                  onClick={() => setStatus(f.value)}
                  className={`rounded border px-4 py-2.5 text-sm font-semibold ${
                    status === f.value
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
            <p className="mt-8 text-neutral-600">Tidak ada kampanye yang cocok.</p>
          ) : (
            <ul className="mt-8 divide-y divide-neutral-200 rounded-md border border-neutral-200 bg-white">
              {rows.map((c) => (
                <li key={c.id} className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_auto_auto] md:items-center md:gap-8">
                  <div className="min-w-0">
                    <Link
                      href={`/audit/${c.id}`}
                      className="font-semibold text-neutral-900 underline-offset-4 hover:underline"
                    >
                      {c.title}
                    </Link>
                    <p className="text-sm text-neutral-500">
                      {c.mosqueName}, {c.location}. {c.totalBlocks} catatan
                      {c.ended && ". Penggalangan selesai"}
                    </p>
                  </div>
                  <p className="text-sm text-neutral-600 tabular-nums md:text-right">
                    Masuk <span className="font-semibold text-neutral-900">{formatRupiah(c.inflow)}</span>
                    <br className="hidden md:block" />
                    <span className="md:hidden">, </span>
                    keluar <span className="font-semibold text-neutral-900">{formatRupiah(c.outflow)}</span>
                  </p>
                  <p
                    className={`flex items-center gap-1.5 text-sm font-semibold md:w-44 ${c.isValid ? "text-hijau" : "text-red-700"}`}
                  >
                    {c.isValid ? <ShieldCheck className="h-4 w-4 shrink-0" /> : <ShieldAlert className="h-4 w-4 shrink-0" />}
                    {c.isValid ? "Utuh" : `${c.brokenBlocks} catatan diubah`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
