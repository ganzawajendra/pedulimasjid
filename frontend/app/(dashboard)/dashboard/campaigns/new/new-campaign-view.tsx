"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, ImageUp, Loader2, X } from "lucide-react";
import { createCampaignAction, type CreateCampaignResult } from "./action";
import type { Campaign } from "@/lib/data";
import Breadcrumb from "@/components/breadcrumb";
import { jakarta } from "@/lib/fonts";

// Aturan foto (sama dengan backend)
const MAX_BYTES = 10 * 1024 * 1024;
const MIN_DAMAGE = 3;
const MAX_DAMAGE = 5;
const ACCEPT = "image/jpeg,image/png";
const ALLOWED_EXT = /\.(jpe?g|png)$/i;

type MosqueOption = { mosque_id: number; mosque_name: string };
type Photo = { id: string; file: File; url: string };
type FieldKey = "title" | "description" | "target_amount" | "end_date" | "mosque_id" | "context_photo" | "damage_photos";
type Errors = Partial<Record<FieldKey | "form", string>>;

interface NewCampaignViewProps {
  activeCampaign: Campaign | null;
  mosques: MosqueOption[];
}

// Tanggal hari ini menurut WIB (sama dengan aturan backend), format YYYY-MM-DD
const todayWib = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

const pct = (p: number | null | undefined) =>
  p == null ? "-" : `${(p * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

function checkFile(file: File): string | null {
  if (!ALLOWED_EXT.test(file.name) && !["image/jpeg", "image/png"].includes(file.type)) {
    return `"${file.name}": hanya JPG atau PNG yang didukung.`;
  }
  if (file.size > MAX_BYTES) return `"${file.name}": ukuran melebihi 10 MB.`;
  return null;
}

function toPhoto(file: File): Photo {
  return { id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`, file, url: URL.createObjectURL(file) };
}

// Kode error backend -> field form yang ditandai
const CODE_FIELD: Record<string, FieldKey> = {
  END_DATE_INVALID: "end_date",
  MOSQUE_NOT_FOUND: "mosque_id",
  CONTEXT_PHOTO_REQUIRED: "context_photo",
  DAMAGE_PHOTO_COUNT_INVALID: "damage_photos",
};

export default function NewCampaignView({ activeCampaign, mosques }: NewCampaignViewProps) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    target_amount: 0,
    end_date: "",
    mosque_id: mosques[0]?.mosque_id ?? 0,
  });
  const [contextPhoto, setContextPhoto] = useState<Photo | null>(null);
  const [damagePhotos, setDamagePhotos] = useState<Photo[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<CreateCampaignResult | null>(null);

  const contextInputRef = useRef<HTMLInputElement>(null);
  const damageInputRef = useRef<HTMLInputElement>(null);

  // Lepas object URL saat komponen ditutup
  const photosRef = useRef<Photo[]>([]);
  useEffect(() => {
    photosRef.current = [...(contextPhoto ? [contextPhoto] : []), ...damagePhotos];
  }, [contextPhoto, damagePhotos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  // P(Rusak) per foto dari pengajuan terakhir yang ditolak Model B, per id foto
  const [scores, setScores] = useState<Record<string, number | null>>({});

  const minDate = todayWib();
  const campaign = result?.ok ? result.campaign : null;

  const clearError = (key: FieldKey) =>
    setErrors((prev) => (prev[key] || prev.form ? { ...prev, [key]: undefined, form: undefined } : prev));

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: name === "mosque_id" ? Number(value) : value }));
    clearError(name as FieldKey);
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, target_amount: Number(e.target.value.replace(/\D/g, "")) }));
    clearError("target_amount");
  };

  // ----------------------------------------------------------- foto konteks
  const selectContext = (file: File | undefined) => {
    if (!file) return;
    const msg = checkFile(file);
    if (msg) {
      setErrors((prev) => ({ ...prev, context_photo: msg }));
      return;
    }
    if (contextPhoto) URL.revokeObjectURL(contextPhoto.url);
    setContextPhoto(toPhoto(file));
    clearError("context_photo");
  };

  // --------------------------------------------------------- foto kerusakan
  const addDamage = (files: FileList | File[] | null) => {
    if (!files) return;
    const list = Array.from(files);
    const problems: string[] = [];
    const room = MAX_DAMAGE - damagePhotos.length;
    const accepted: Photo[] = [];
    for (const f of list) {
      const msg = checkFile(f);
      if (msg) problems.push(msg);
      else if (accepted.length < room) accepted.push(toPhoto(f));
      else problems.push(`Maksimal ${MAX_DAMAGE} foto close-up; "${f.name}" tidak ditambahkan.`);
    }
    if (accepted.length) setDamagePhotos((prev) => [...prev, ...accepted]);
    setErrors((prev) => ({ ...prev, damage_photos: problems.length ? problems.join(" ") : undefined, form: undefined }));
  };

  const removeDamage = (id: string) => {
    setDamagePhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((p) => p.id !== id);
    });
    clearError("damage_photos");
  };

  // ------------------------------------------------------------- validasi
  const validate = (): Errors => {
    const e: Errors = {};
    if (!form.title.trim()) e.title = "Judul wajib diisi.";
    if (form.description.trim().length < 10) e.description = "Deskripsi minimal 10 karakter.";
    if (!(form.target_amount > 0)) e.target_amount = "Target dana harus lebih dari 0.";
    if (!form.end_date) e.end_date = "Tanggal berakhir wajib diisi.";
    else if (form.end_date < minDate) e.end_date = "Tanggal berakhir tidak boleh sebelum hari ini.";
    if (!form.mosque_id) e.mosque_id = "Pilih masjid.";
    if (!contextPhoto) e.context_photo = "Foto bangunan masjid wajib diunggah.";
    if (damagePhotos.length < MIN_DAMAGE || damagePhotos.length > MAX_DAMAGE)
      e.damage_photos = `Unggah ${MIN_DAMAGE} sampai ${MAX_DAMAGE} foto close-up kerusakan.`;
    return e;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    const fd = new FormData();
    fd.append("title", form.title.trim());
    fd.append("description", form.description);
    fd.append("target_amount", String(form.target_amount));
    fd.append("end_date", form.end_date);
    fd.append("mosque_id", String(form.mosque_id));
    fd.append("context_photo", contextPhoto!.file);
    damagePhotos.forEach((p) => fd.append("damage_photos", p.file));

    setIsSubmitting(true);
    setResult(null);
    try {
      const res = await createCampaignAction(fd);
      setResult(res);
      if (res.ok && res.campaign.rejected_by === "model_b") {
        const damage = res.campaign.photos.filter((x) => x.kind === "damage");
        setScores(Object.fromEntries(damagePhotos.map((p, i) => [p.id, damage[i]?.p_rusak ?? null])));
      } else {
        setScores({});
      }
      if (!res.ok) {
        const next: Errors = { form: res.message };
        const field = CODE_FIELD[res.code];
        if (field) next[field] = res.message;
        else if (res.code.startsWith("PHOTO_")) next.form = res.message;
        for (const f of res.fields) {
          if (f.field in form || f.field === "context_photo" || f.field === "damage_photos") {
            next[f.field as FieldKey] = f.message;
          }
        }
        setErrors(next);
      }
    } catch {
      setErrors({ form: "Gagal mengirim pengajuan. Periksa koneksi lalu coba lagi." });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ======================================================= tampilan khusus
  const crumbs = <Breadcrumb items={[{ href: "/dashboard", label: "Dashboard" }]} current="Ajukan renovasi" />;

  if (campaign && campaign.status === "active") {
    return <SuccessView campaign={campaign} crumbs={crumbs} />;
  }

  if (activeCampaign) {
    return (
      <Notice crumbs={crumbs} title="Masjid Anda masih punya kampanye berjalan">
        <p className="text-neutral-700">
          Setiap masjid hanya boleh menjalankan satu kampanye dalam satu waktu, supaya buku kasnya tidak tercampur.
          Kampanye berikutnya bisa diajukan setelah <strong>{activeCampaign.title}</strong> selesai.
        </p>
        <Link href={`/dashboard/campaigns/mine/${activeCampaign.proposal_id}`} className={`${primaryClass} inline-block`}>
          Kelola kampanye berjalan
        </Link>
      </Notice>
    );
  }

  if (mosques.length === 0) {
    return (
      <Notice crumbs={crumbs} title="Belum ada masjid terdaftar">
        <p className="text-neutral-700">Daftarkan masjid terlebih dahulu sebelum mengajukan renovasi.</p>
        <Link href="/dashboard/mosques/create" className={`${primaryClass} inline-block`}>
          Daftarkan masjid
        </Link>
      </Notice>
    );
  }

  const inputCls = (key: FieldKey) => `${inputClass} ${errors[key] ? "border-red-500" : ""}`;
  const rejected = campaign && campaign.status === "rejected" ? campaign : null;

  // ============================================================ form utama
  return (
    <div className={`${jakarta.className} mx-auto max-w-6xl space-y-8`}>
      <header className="space-y-3">
        {crumbs}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">Ajukan renovasi</h1>
        <p className="max-w-2xl text-neutral-700">
          Isi rincian kebutuhan, lalu unggah satu foto bangunan masjid dan 3–5 foto close-up kerusakan. Foto diperiksa
          otomatis saat dikirim, dan kampanye langsung tampil di halaman publik bila lolos.
        </p>
      </header>

      <form onSubmit={handleSubmit} noValidate className="grid items-start gap-8 lg:grid-cols-[1fr_0.8fr]">
        <div className="min-w-0 space-y-8">
          <section className="space-y-5 rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
            <h2 className="text-lg font-bold text-neutral-900">Rincian usulan</h2>

            {mosques.length > 1 && (
              <Field label="Masjid" htmlFor="mosqueSelect" error={errors.mosque_id}>
                <select id="mosqueSelect" name="mosque_id" value={form.mosque_id} onChange={handleChange} className={inputCls("mosque_id")}>
                  {mosques.map((m) => (
                    <option key={m.mosque_id} value={m.mosque_id}>
                      {m.mosque_name}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            <Field label="Judul" htmlFor="titleInput" error={errors.title}>
              <input
                id="titleInput"
                name="title"
                type="text"
                maxLength={200}
                value={form.title}
                onChange={handleChange}
                placeholder="Perbaikan dinding retak dan plafon ruang utama"
                className={inputCls("title")}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Target dana" htmlFor="amountInput" error={errors.target_amount}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500">Rp</span>
                  <input
                    id="amountInput"
                    name="target_amount"
                    type="text"
                    inputMode="numeric"
                    value={form.target_amount ? form.target_amount.toLocaleString("id-ID") : ""}
                    onChange={handleAmountChange}
                    placeholder="0"
                    className={`${inputCls("target_amount")} pl-11 font-semibold tabular-nums`}
                  />
                </div>
              </Field>

              <Field label="Penggalangan berakhir" htmlFor="endDate" error={errors.end_date}>
                <input
                  id="endDate"
                  name="end_date"
                  type="date"
                  min={minDate}
                  value={form.end_date}
                  onChange={handleChange}
                  className={inputCls("end_date")}
                />
              </Field>
            </div>

            <Field
              label="Deskripsi"
              htmlFor="descTextarea"
              error={errors.description}
              hint="Ceritakan kerusakannya, dampaknya bagi jamaah, dan kebutuhan material secara ringkas."
            >
              <textarea
                id="descTextarea"
                name="description"
                rows={6}
                maxLength={5000}
                value={form.description}
                onChange={handleChange}
                placeholder="Dinding sisi barat retak sejak gempa tahun lalu dan plafon bocor saat hujan…"
                className={`${inputCls("description")} resize-none`}
              />
            </Field>
          </section>

          <section className="space-y-4 rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Foto bangunan masjid</h2>
              <p className="mt-1 text-neutral-700">Satu foto bangunan dari luar dan terlihat utuh. Diperiksa oleh Model A.</p>
            </div>
            <input
              ref={contextInputRef}
              type="file"
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => {
                selectContext(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {contextPhoto ? (
              <div className="relative aspect-video w-full overflow-hidden rounded bg-neutral-100">
                <Image src={contextPhoto.url} alt="Foto bangunan masjid" fill unoptimized className="object-cover" />
                <button
                  type="button"
                  onClick={() => contextInputRef.current?.click()}
                  className="absolute bottom-3 right-3 rounded bg-white px-3 py-2 text-sm font-semibold text-neutral-900 shadow hover:bg-neutral-50"
                >
                  Ganti foto
                </button>
              </div>
            ) : (
              <DropZone
                onClick={() => contextInputRef.current?.click()}
                onFiles={(files) => selectContext(files[0])}
                hasError={Boolean(errors.context_photo)}
                text="Pilih atau seret foto bangunan masjid"
              />
            )}
            <ErrorText message={errors.context_photo} />
          </section>

          <section className="space-y-4 rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-bold text-neutral-900">Foto close-up kerusakan</h2>
                <span className="text-sm tabular-nums text-neutral-600">
                  {damagePhotos.length} dari {MIN_DAMAGE}–{MAX_DAMAGE}
                </span>
              </div>
              <p className="mt-1 text-neutral-700">
                Ambil dari jarak 0,5–1 meter dengan bagian yang rusak di tengah foto. Diperiksa oleh Model B.
              </p>
            </div>
            <input
              ref={damageInputRef}
              type="file"
              accept={ACCEPT}
              multiple
              className="hidden"
              onChange={(e) => {
                addDamage(e.target.files);
                e.target.value = "";
              }}
            />
            {damagePhotos.length > 0 && (
              <ul className="grid grid-cols-3 gap-3">
                {damagePhotos.map((p, i) => {
                  const score = scores[p.id];
                  return (
                    <li key={p.id} className="relative aspect-square overflow-hidden rounded bg-neutral-100">
                      <Image src={p.url} alt={`Foto kerusakan ${i + 1}`} fill unoptimized className="object-cover" />
                      <button
                        type="button"
                        onClick={() => removeDamage(p.id)}
                        aria-label={`Hapus foto ${i + 1}`}
                        className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-papan-tepi/85 text-kapur hover:bg-papan-tepi"
                      >
                        <X aria-hidden className="h-4 w-4" />
                      </button>
                      {score !== undefined && (
                        <span className="absolute inset-x-0 bottom-0 bg-papan-tepi/85 px-1.5 py-1 text-center text-xs tabular-nums text-kapur">
                          Rusak {pct(score)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {damagePhotos.length < MAX_DAMAGE && (
              <DropZone
                onClick={() => damageInputRef.current?.click()}
                onFiles={addDamage}
                hasError={Boolean(errors.damage_photos)}
                text={damagePhotos.length ? "Tambah foto close-up" : "Pilih atau seret 3–5 foto close-up"}
              />
            )}
            <ErrorText message={errors.damage_photos} />
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24">
          <section
            aria-label="Pemeriksaan foto"
            aria-live="polite"
            className="rounded-md border-[6px] border-papan-tepi bg-papan p-6 text-kapur shadow-[0_18px_40px_-24px_rgba(26,51,41,0.9)]"
          >
            {isSubmitting ? (
              <CheckingBoard />
            ) : rejected ? (
              <RejectedBoard campaign={rejected} />
            ) : (
              <ChecklistBoard hasContext={Boolean(contextPhoto)} damageCount={damagePhotos.length} />
            )}
          </section>

          <section className="space-y-5 rounded-md border border-neutral-200 bg-white p-6">
            {errors.form && !rejected && (
              <p role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                {errors.form}
              </p>
            )}
            <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className={`${primaryClass} w-full`}>
              {isSubmitting ? "Memeriksa foto" : rejected ? "Ajukan ulang dengan foto baru" : "Kirim pengajuan"}
            </button>
            <p className="text-sm text-neutral-600">
              Keputusan diambil otomatis oleh kedua model. Pengajuan yang ditolak tetap tercatat beserta alasannya di daftar
              kampanye Anda.
            </p>
          </section>
        </aside>
      </form>
    </div>
  );
}

// =============================================================== komponen kecil
const inputClass =
  "w-full rounded border border-neutral-300 bg-white px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30";
const primaryClass =
  "rounded bg-hijau px-5 py-3 font-semibold text-white hover:bg-papan-tepi disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600";
const secondaryClass = "rounded border border-neutral-300 bg-white px-5 py-3 font-semibold text-neutral-800 hover:bg-neutral-50";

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
      {error ? <ErrorText message={error} /> : hint && <p className="mt-2 text-sm text-neutral-600">{hint}</p>}
    </div>
  );
}

function ErrorText({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-2 text-sm text-red-700">{message}</p>;
}

function DropZone({
  onClick,
  onFiles,
  text,
  hasError,
}: {
  onClick: () => void;
  onFiles: (files: FileList) => void;
  text: string;
  hasError?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files?.length) onFiles(e.dataTransfer.files);
      }}
      className={`flex cursor-pointer items-center gap-4 rounded border-2 border-dashed p-5 focus:outline-2 focus:outline-hijau/40 ${
        dragging
          ? "border-hijau bg-hijau/5"
          : hasError
          ? "border-red-400 bg-red-50/50"
          : "border-neutral-300 hover:border-neutral-400"
      }`}
    >
      <ImageUp aria-hidden className="h-8 w-8 shrink-0 text-hijau" />
      <span>
        <span className="block font-semibold text-neutral-900">{text}</span>
        <span className="block text-sm text-neutral-600">JPG atau PNG, maksimal 10 MB per foto.</span>
      </span>
    </div>
  );
}

/** Baris papan dengan garis titik-titik, sama seperti papan kas di halaman lain. */
function BoardRow({ label, value, tone }: { label: string; value: string; tone?: "ok" | "bad" }) {
  return (
    <div className="flex items-baseline gap-3">
      <dt className="text-kapur/85">{label}</dt>
      <span aria-hidden className="flex-1 translate-y-[-4px] border-b border-dotted border-kapur/35" />
      <dd className={`font-semibold tabular-nums ${tone === "ok" ? "text-kapur-kuning" : tone === "bad" ? "text-red-300" : ""}`}>
        {value}
      </dd>
    </div>
  );
}

function ChecklistBoard({ hasContext, damageCount }: { hasContext: boolean; damageCount: number }) {
  const damageOk = damageCount >= MIN_DAMAGE && damageCount <= MAX_DAMAGE;
  return (
    <>
      <h2 className="text-lg font-bold">Pemeriksaan foto</h2>
      <p className="mt-2 text-kapur/85">
        Model A memastikan foto bangunan adalah masjid. Bila lolos, Model B menilai rata-rata peluang rusak dari foto
        close-up.
      </p>
      <dl className="mt-5 space-y-3">
        <BoardRow label="Foto bangunan" value={hasContext ? "siap" : "belum ada"} tone={hasContext ? "ok" : undefined} />
        <BoardRow
          label="Foto kerusakan"
          value={damageOk ? `${damageCount} siap` : `${damageCount} dari ${MIN_DAMAGE}–${MAX_DAMAGE}`}
          tone={damageOk ? "ok" : undefined}
        />
      </dl>
    </>
  );
}

function CheckingBoard() {
  return (
    <>
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Loader2 aria-hidden className="h-5 w-5 animate-spin text-kapur-kuning" />
        Memeriksa foto
      </h2>
      <p className="mt-2 text-kapur/85">
        Model A memeriksa foto bangunan, lalu Model B memeriksa foto kerusakan. Biasanya hanya beberapa detik.
      </p>
    </>
  );
}

function RejectedBoard({ campaign }: { campaign: Campaign }) {
  const byA = campaign.rejected_by === "model_a";
  return (
    <>
      <h2 className="text-lg font-bold">Ditolak di {byA ? "Model A" : "Model B"}</h2>
      <p className="mt-2 text-kapur/85">{campaign.rejection_reason}</p>
      <dl className="mt-5 space-y-3">
        <BoardRow label="Skor masjid" value={pct(campaign.p_masjid)} tone={byA ? "bad" : "ok"} />
        <BoardRow label="Rata-rata rusak" value={byA ? "tidak dijalankan" : pct(campaign.p_rusak_mean)} tone={byA ? undefined : "bad"} />
      </dl>
      <p className="mt-5 border-t border-kapur/30 pt-4 text-sm text-kapur/85">
        {byA
          ? "Ganti foto bangunan dengan foto masjid yang utuh dari jarak lebih jauh, lalu ajukan ulang."
          : "Ganti foto close-up sesuai petunjuk; skor tiap foto tampil di pratinjau."}{" "}
        Pengajuan ini tercatat sebagai kampanye #{campaign.proposal_id}.
      </p>
    </>
  );
}

function Notice({ crumbs, title, children }: { crumbs: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className={`${jakarta.className} mx-auto max-w-3xl space-y-4`}>
      {crumbs}
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">{title}</h1>
      {children}
    </div>
  );
}

function SuccessView({ campaign, crumbs }: { campaign: Campaign; crumbs: React.ReactNode }) {
  return (
    <div className={`${jakarta.className} mx-auto max-w-3xl space-y-6`}>
      {crumbs}
      <div className="rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2 aria-hidden className="mt-1 h-7 w-7 shrink-0 text-hijau" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-neutral-900">{campaign.title} sudah tayang</h1>
            <p className="mt-2 text-neutral-700">
              Foto lolos pemeriksaan Model A dan Model B, dan kampanye kini tampil di halaman publik.
            </p>
          </div>
        </div>
        <dl className="mt-6 space-y-2 rounded bg-neutral-50 p-4 text-neutral-800">
          <div className="flex justify-between gap-3">
            <dt>Skor masjid (Model A)</dt>
            <dd className="font-semibold tabular-nums">{pct(campaign.p_masjid)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Rata-rata rusak (Model B)</dt>
            <dd className="font-semibold tabular-nums">{pct(campaign.p_rusak_mean)}</dd>
          </div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/dashboard/campaigns/mine/${campaign.proposal_id}`} className={primaryClass}>
            Lihat kampanye
          </Link>
          <Link href="/dashboard" className={secondaryClass}>
            Ke dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
