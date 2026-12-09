"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileText,
  ImagePlus,
  Info,
  Loader2,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import { createCampaignAction, type CreateCampaignResult } from "./action";
import type { Campaign } from "@/lib/data";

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
  const [isDragging, setIsDragging] = useState(false);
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
    if (!contextPhoto) e.context_photo = "Foto konteks (bangunan masjid dari luar) wajib diunggah.";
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
  if (campaign && campaign.status === "active") {
    return <SuccessView campaign={campaign} />;
  }

  if (activeCampaign) {
    return (
      <div className="max-w-xl mx-auto my-12 p-6 bg-white rounded border border-neutral-200 text-center space-y-4 shadow-sm">
        <div className="size-14 flex items-center justify-center mx-auto text-xl font-bold">⚠️</div>
        <h2 className="text-base font-bold text-neutral-900">Masjid Anda Masih Memiliki Kampanye Aktif</h2>
        <p className="text-xs text-neutral-600 leading-relaxed">
          Sesuai ketentuan platform, setiap masjid hanya diperbolehkan mengoperasikan 1 kampanye aktif dalam satu waktu demi transparansi mutasi kas.
        </p>
        <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-left">
          <p className="text-xs uppercase font-semibold text-neutral-400">Kampanye Berjalan:</p>
          <p className="font-semibold text-sm text-neutral-800">{activeCampaign.title}</p>
        </div>
        <Link
          href={`/dashboard/campaigns/mine/${activeCampaign.proposal_id}`}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-neutral-900 text-white rounded text-xs font-semibold cursor-pointer"
        >
          <span>Kelola Kampanye Aktif</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  if (mosques.length === 0) {
    return (
      <div className="max-w-xl mx-auto my-12 p-6 bg-white rounded border border-neutral-200 text-center space-y-3 shadow-sm">
        <Building2 className="w-8 h-8 mx-auto text-neutral-400" />
        <h2 className="text-base font-bold text-neutral-900">Belum Ada Masjid Terdaftar</h2>
        <p className="text-xs text-neutral-600">Daftarkan masjid terlebih dahulu sebelum mengajukan kampanye.</p>
        <Link
          href="/dashboard/mosques/create"
          className="inline-block px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700"
        >
          Daftarkan Masjid
        </Link>
      </div>
    );
  }

  const inputCls = (key: FieldKey) =>
    `w-full px-4 py-2.5 bg-neutral-50 border rounded-xl text-xs sm:text-sm text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:bg-white transition-colors ${
      errors[key] ? "border-red-400 focus:border-red-500" : "border-neutral-300 focus:border-neutral-900"
    }`;

  const rejected = campaign && campaign.status === "rejected" ? campaign : null;

  // ============================================================ form utama
  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <section className="bg-white rounded p-6 sm:p-8 border border-neutral-200 shadow-xs space-y-2">
        <h1 className="text-xl sm:text-2xl font-extrabold text-neutral-900 tracking-tight">
          Pengajuan Usulan Renovasi &amp; Verifikasi AI
        </h1>
        <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
          Lengkapi rincian kebutuhan perbaikan, lalu unggah 1 foto bangunan masjid dan 3–5 foto close-up kerusakan.
          Setelah dikirim, sistem memeriksa foto secara otomatis: Model A memastikan foto konteks adalah masjid,
          lalu Model B mendeteksi kerusakan. Kampanye langsung aktif bila keduanya lolos.
        </p>
      </section>

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ============================== KOLOM KIRI ============================== */}
        <div className="lg:col-span-7 space-y-6">
          {/* Informasi umum */}
          <div className="bg-white rounded p-6 sm:p-7 border border-neutral-200 shadow-xs space-y-5">
            <div className="flex items-center gap-2 text-neutral-900 font-bold text-base border-b border-neutral-100 pb-3">
              <FileText className="w-4 h-4 text-emerald-600" />
              <h2>Informasi Umum Usulan</h2>
            </div>

            <div className="space-y-4">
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

              <Field label="Judul Pengajuan Renovasi" htmlFor="titleInput" error={errors.title}>
                <input
                  id="titleInput"
                  name="title"
                  type="text"
                  maxLength={200}
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Contoh: Renovasi Dinding Retak Struktur & Plafon Ruang Utama"
                  className={inputCls("title")}
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Target Kebutuhan Dana" htmlFor="amountInput" error={errors.target_amount}>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-xs text-neutral-500">Rp</span>
                    <input
                      id="amountInput"
                      name="target_amount"
                      type="text"
                      inputMode="numeric"
                      value={form.target_amount ? form.target_amount.toLocaleString("id-ID") : ""}
                      onChange={handleAmountChange}
                      placeholder="0"
                      className={`${inputCls("target_amount")} pl-10 font-bold`}
                    />
                  </div>
                </Field>

                <Field label="Tanggal Berakhir Kampanye" htmlFor="endDate" error={errors.end_date}>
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

              <Field label="Deskripsi & Rincian Kebutuhan" htmlFor="descTextarea" error={errors.description}>
                <textarea
                  id="descTextarea"
                  name="description"
                  rows={6}
                  maxLength={5000}
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Jelaskan latar belakang kerusakan fasilitas, kendala jamaah saat beribadah, serta rincian alokasi kebutuhan material secara ringkas..."
                  className={`${inputCls("description")} resize-none leading-relaxed`}
                />
              </Field>
            </div>
          </div>

          {/* Foto konteks */}
          <div className="bg-white rounded p-6 sm:p-7 border border-neutral-200 shadow-xs space-y-4">
            <SectionTitle
              icon={<Building2 className="w-4 h-4 text-emerald-600" />}
              title="1. Foto Konteks Bangunan Masjid"
              hint="1 foto lebar bangunan masjid dari luar, terlihat utuh. Diperiksa oleh Model A."
            />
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
              <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100">
                <Image src={contextPhoto.url} alt="Foto konteks masjid" fill unoptimized className="object-cover" />
                <div className="absolute bottom-2 right-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => contextInputRef.current?.click()}
                    className="text-[11px] font-semibold bg-white/90 hover:bg-white text-neutral-900 px-3 py-1.5 rounded-lg shadow cursor-pointer"
                  >
                    Ganti Foto
                  </button>
                </div>
              </div>
            ) : (
              <DropZone
                onClick={() => contextInputRef.current?.click()}
                onFiles={(files) => selectContext(files[0])}
                hasError={Boolean(errors.context_photo)}
                text="Klik atau seret foto bangunan masjid"
              />
            )}
            <ErrorText message={errors.context_photo} />
          </div>

          {/* Foto kerusakan */}
          <div className="bg-white rounded p-6 sm:p-7 border border-neutral-200 shadow-xs space-y-4">
            <SectionTitle
              icon={<ImagePlus className="w-4 h-4 text-emerald-600" />}
              title={`2. Foto Close-up Kerusakan (${damagePhotos.length}/${MAX_DAMAGE})`}
              hint="3–5 foto dari jarak dekat (± 0,5–1 meter), area rusak berada di tengah foto. Diperiksa oleh Model B."
            />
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
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                {damagePhotos.map((p, i) => {
                  const score = scores[p.id];
                  return (
                    <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border border-neutral-200 bg-neutral-100">
                      <Image src={p.url} alt={`Foto kerusakan ${i + 1}`} fill unoptimized className="object-cover" />
                      <button
                        type="button"
                        onClick={() => removeDamage(p.id)}
                        aria-label={`Hapus foto ${i + 1}`}
                        className="absolute top-1 right-1 size-6 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      {score !== undefined && (
                        <span className="absolute bottom-1 left-1 text-[10px] font-mono bg-black/75 text-white px-1.5 py-0.5 rounded">
                          P(Rusak) {pct(score)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {damagePhotos.length < MAX_DAMAGE && (
              <DropZone
                onClick={() => damageInputRef.current?.click()}
                onFiles={addDamage}
                hasError={Boolean(errors.damage_photos)}
                isDragging={isDragging}
                setIsDragging={setIsDragging}
                text={damagePhotos.length ? "Tambah foto close-up lain" : "Klik atau seret 3–5 foto close-up kerusakan"}
              />
            )}
            <ErrorText message={errors.damage_photos} />
          </div>
        </div>

        {/* ============================== KOLOM KANAN ============================= */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
          <div className="bg-neutral-900 text-white rounded p-6 border border-neutral-700 shadow-sm space-y-5">
            <div className="flex items-center gap-2 border-b border-neutral-800 pb-3">
              <div className="w-7 h-7 rounded-lg bg-white/10 text-emerald-400 flex items-center justify-center">
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-white">Panel Verifikasi Computer Vision</h3>
                <p className="text-[10px] text-neutral-400">Keputusan otomatis oleh dua model MobileNetV2</p>
              </div>
            </div>

            {isSubmitting ? (
              <div className="py-10 px-4 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-950/80 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
                  <Loader2 className="w-8 h-8 animate-spin" />
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-xs text-emerald-300">Mengunggah dan menganalisis foto…</p>
                  <p className="text-[11px] text-neutral-400">Model A memeriksa foto konteks, lalu Model B memeriksa foto kerusakan. Biasanya beberapa detik.</p>
                </div>
              </div>
            ) : rejected ? (
              <RejectedPanel campaign={rejected} />
            ) : (
              <ChecklistPanel hasContext={Boolean(contextPhoto)} damageCount={damagePhotos.length} />
            )}
          </div>

          <div className="bg-white rounded p-6 border border-neutral-200 shadow-xs space-y-4">
            {errors.form && !rejected && (
              <div role="alert" className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errors.form}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-5 rounded font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-99 shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menganalisis Foto…</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{rejected ? "Ajukan Ulang dengan Foto Baru" : "Ajukan & Verifikasi Kampanye"}</span>
                </>
              )}
            </button>
            <p className="text-[11px] text-neutral-500 leading-relaxed flex items-start gap-1.5 pt-1 border-t border-neutral-100">
              <Info className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
              <span>
                Status kampanye ditentukan otomatis oleh model tanpa verifikasi manual. Pengajuan yang ditolak tetap tercatat beserta alasannya di daftar kampanye Anda.
              </span>
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}

// =============================================================== komponen kecil
function Field({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-neutral-800">
        {label} <span className="text-red-500">*</span>
      </label>
      {children}
      <ErrorText message={error} />
    </div>
  );
}

function ErrorText({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-[11px] text-red-600">{message}</p>;
}

function SectionTitle({ icon, title, hint }: { icon: React.ReactNode; title: string; hint: string }) {
  return (
    <div className="border-b border-neutral-100 pb-3 space-y-1">
      <div className="flex items-center gap-2 text-neutral-900 font-bold text-base">
        {icon}
        <h2>
          {title} <span className="text-red-500">*</span>
        </h2>
      </div>
      <p className="text-[11px] text-neutral-500 leading-relaxed">{hint}</p>
    </div>
  );
}

function DropZone({
  onClick,
  onFiles,
  text,
  hasError,
  isDragging: draggingProp,
  setIsDragging: setDraggingProp,
}: {
  onClick: () => void;
  onFiles: (files: FileList) => void;
  text: string;
  hasError?: boolean;
  isDragging?: boolean;
  setIsDragging?: (v: boolean) => void;
}) {
  const [localDragging, setLocalDragging] = useState(false);
  const dragging = draggingProp ?? localDragging;
  const setDragging = setDraggingProp ?? setLocalDragging;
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
      className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-2 ${
        dragging
          ? "border-emerald-500 bg-emerald-50/50"
          : hasError
          ? "border-red-300 bg-red-50/40"
          : "border-neutral-300 hover:border-neutral-400 bg-neutral-50/30 hover:bg-neutral-50"
      }`}
    >
      <div className="w-11 h-11 rounded-2xl bg-white border border-neutral-200 shadow-xs flex items-center justify-center">
        <UploadCloud className="w-5 h-5 text-emerald-600" />
      </div>
      <p className="font-bold text-xs sm:text-sm text-neutral-900">{text}</p>
      <p className="text-[11px] text-neutral-500">
        Format: <strong>JPG, JPEG, PNG</strong> · maks. 10 MB per foto
      </p>
    </div>
  );
}

function ChecklistPanel({ hasContext, damageCount }: { hasContext: boolean; damageCount: number }) {
  const damageOk = damageCount >= MIN_DAMAGE && damageCount <= MAX_DAMAGE;
  const steps = [
    { ok: hasContext, title: "Foto konteks", desc: "Model A: apakah foto menunjukkan bangunan masjid?" },
    { ok: damageOk, title: `Foto kerusakan (${damageCount}/${MIN_DAMAGE}–${MAX_DAMAGE})`, desc: "Model B: rata-rata peluang rusak dari semua foto close-up." },
  ];
  return (
    <div className="space-y-4">
      <p className="text-[11px] text-neutral-400 leading-relaxed">
        Model B hanya dijalankan bila Model A mengenali foto konteks sebagai masjid. Kampanye aktif bila kedua model lolos.
      </p>
      <ul className="space-y-3">
        {steps.map((s) => (
          <li key={s.title} className="flex items-start gap-3 bg-neutral-950 p-3 rounded-xl border border-neutral-800">
            {s.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <div className="w-4 h-4 rounded-full border-2 border-neutral-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-xs font-semibold text-neutral-200">{s.title}</p>
              <p className="text-[11px] text-neutral-500">{s.desc}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RejectedPanel({ campaign }: { campaign: Campaign }) {
  const byA = campaign.rejected_by === "model_a";
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 bg-red-950/60 border border-red-800/70 rounded-xl p-3.5">
        <XCircle className="w-5 h-5 text-red-400 shrink-0" />
        <div className="space-y-1">
          <p className="text-xs font-bold text-red-200">
            Pengajuan ditolak {byA ? "pada pemeriksaan foto konteks (Model A)" : "pada pemeriksaan kerusakan (Model B)"}
          </p>
          <p className="text-[11px] text-red-100/90 leading-relaxed">{campaign.rejection_reason}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800">
          <dt className="text-[11px] text-neutral-400">Skor masjid (Model A)</dt>
          <dd className="font-mono font-bold text-sm">{pct(campaign.p_masjid)}</dd>
        </div>
        <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800">
          <dt className="text-[11px] text-neutral-400">Rata-rata P(Rusak) (Model B)</dt>
          <dd className="font-mono font-bold text-sm">{byA ? "tidak dijalankan" : pct(campaign.p_rusak_mean)}</dd>
        </div>
      </dl>
      <p className="text-[11px] text-neutral-400 leading-relaxed">
        {byA
          ? "Ganti foto konteks dengan foto bangunan masjid secara utuh dari jarak lebih jauh, lalu ajukan ulang."
          : "Ganti foto close-up sesuai petunjuk di atas, lalu ajukan ulang. Skor per foto ditampilkan pada pratinjau."}{" "}
        Pengajuan ini tercatat sebagai kampanye ditolak (#{campaign.proposal_id}).
      </p>
    </div>
  );
}

function SuccessView({ campaign }: { campaign: Campaign }) {
  return (
    <div className="max-w-xl mx-auto my-12 p-6 sm:p-8 bg-white rounded border border-neutral-200 text-center space-y-5 shadow-sm">
      <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-neutral-900">Kampanye Aktif</h2>
        <p className="text-xs text-neutral-600">
          Foto lolos verifikasi Model A dan Model B. Kampanye <strong>{campaign.title}</strong> kini tampil di halaman publik.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-left">
        <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200">
          <dt className="text-[11px] text-neutral-500">Skor masjid (Model A)</dt>
          <dd className="font-mono font-bold text-sm text-neutral-900">{pct(campaign.p_masjid)}</dd>
        </div>
        <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200">
          <dt className="text-[11px] text-neutral-500">Rata-rata P(Rusak) (Model B)</dt>
          <dd className="font-mono font-bold text-sm text-neutral-900">{pct(campaign.p_rusak_mean)}</dd>
        </div>
      </dl>
      <div className="flex flex-col sm:flex-row gap-2 justify-center">
        <Link
          href={`/dashboard/campaigns/mine/${campaign.proposal_id}`}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-900 text-white rounded text-xs font-semibold"
        >
          Lihat Kampanye <ExternalLink className="w-3.5 h-3.5" />
        </Link>
        <Link href="/dashboard" className="inline-flex items-center justify-center px-4 py-2.5 border border-neutral-300 rounded text-xs font-semibold text-neutral-800">
          Ke Dashboard
        </Link>
      </div>
    </div>
  );
}
