"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { registerTakmirAction } from "@/app/(auth)/actions";

export default function TakmirRegistrationForm() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accountCreated, setAccountCreated] = useState(false);

  const [formData, setFormData] = useState({
    // Form Step 1 -> Data Pengurus
    full_name: "",
    phone_number: "",
    email: "",
    password: "",
    // Form Step 2 -> Profil Rumah Ibadah
    mosque_name: "",
    city: "",
    address: "",
    bank_name: "",
    bank_account_number: "",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError(null);
  };

  // Validasi Semua field harus terisi
  const isStep1Valid =
    formData.full_name.trim() !== "" &&
    formData.phone_number.trim() !== "" &&
    formData.email.trim() !== "" &&
    formData.password.trim() !== "";

  // Validasi Semua field profil masjid harus terisi
  const isStep2Valid =
    formData.mosque_name.trim() !== "" &&
    formData.city.trim() !== "" &&
    formData.address.trim() !== "" &&
    formData.bank_name !== "" &&
    formData.bank_account_number.trim() !== "";

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (isSubmitting) return;

  if (step === 1 && isStep1Valid) { setStep(2); return; }
  if (!(step === 2 && isStep2Valid)) return;

  setIsSubmitting(true);
  setError(null);
  try {
      const result = await registerTakmirAction(formData, accountCreated);

      if (result.ok) {
        router.replace("/dashboard"); // replace: tombol Back tidak kembali ke form
        router.refresh();             // paksa layout dasbor mengambil data baru
        return;                       // jangan reset isSubmitting, cegah klik ganda
      }

      setError(result.error);
      if(result.accountCreated) setAccountCreated(true);
      if(result.status === 409 && !result.accountCreated){
        setStep(1);
      }
    } catch {
      setError("Terjadi kesalahan pada server. Coba lagi.");
    }
  setIsSubmitting(false);
};

  const STEPS = ["Data takmir", "Data masjid"] as const;

  return (
    <div className="w-full rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
      <ol className="flex items-center gap-3 border-b border-neutral-200 pb-5">
        {STEPS.map((label, i) => {
          const n = (i + 1) as 1 | 2;
          const done = n < step;
          const current = n === step;
          return (
            <li key={label} aria-current={current ? "step" : undefined} className="flex flex-1 items-center gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  current || done ? "bg-hijau text-white" : "bg-neutral-200 text-neutral-600"
                }`}
              >
                {done ? <Check className="h-4 w-4" /> : n}
              </span>
              <span className={current ? "font-semibold text-neutral-900" : "text-neutral-500"}>{label}</span>
              {i === 0 && <span aria-hidden className="ml-auto hidden h-px flex-1 bg-neutral-300 sm:block" />}
            </li>
          );
        })}
      </ol>

      <form onSubmit={handleSubmit} className="mt-6">
        <fieldset disabled={isSubmitting} className="space-y-5">
          {step === 1 && (
            <>
              <Field label="Nama lengkap" hint="Penanggung jawab kampanye dan pencairan dana.">
                <input
                  type="text"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleChange}
                  placeholder="H. Ahmad Fauzi"
                  autoComplete="name"
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Nomor WhatsApp">
                <input
                  type="tel"
                  name="phone_number"
                  value={formData.phone_number}
                  onChange={handleChange}
                  placeholder="081234567890"
                  autoComplete="tel"
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Email" hint="Dipakai untuk masuk ke dashboard.">
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="nama@email.com"
                  autoComplete="email"
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Kata sandi">
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Buat kata sandi"
                  autoComplete="new-password"
                  className={inputClass}
                  required
                />
              </Field>

              {error && <ErrorText>{error}</ErrorText>}

              <button
                type="button"
                onClick={() => setStep(2)}
                disabled={!isStep1Valid}
                className={`${primaryClass} w-full`}
              >
                Lanjut ke data masjid
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <Field label="Nama masjid" hint="Tampil di halaman kampanye.">
                <input
                  type="text"
                  name="mosque_name"
                  value={formData.mosque_name}
                  onChange={handleChange}
                  placeholder="Masjid Jami' Baiturrahman"
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Kabupaten atau kota" hint="Tampil di kartu kampanye.">
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="Kab. Sleman"
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Alamat lengkap">
                <textarea
                  name="address"
                  rows={3}
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="Jl. Kaliurang KM 12, RT 02/RW 05, Candi Karang"
                  className={`${inputClass} resize-none`}
                  required
                />
              </Field>
              <div role="group" aria-labelledby="rekening-label">
                <span id="rekening-label" className="block font-medium text-neutral-900">
                  Rekening masjid
                </span>
                <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_1.4fr]">
                  <select
                    name="bank_name"
                    value={formData.bank_name}
                    onChange={handleChange}
                    aria-label="Bank"
                    className={inputClass}
                    required
                  >
                    <option value="">Pilih bank</option>
                    <option value="BSI">BSI (Bank Syariah Indonesia)</option>
                    <option value="Mandiri">Bank Mandiri</option>
                    <option value="BRI">Bank BRI</option>
                    <option value="BCA">Bank BCA</option>
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    name="bank_account_number"
                    value={formData.bank_account_number}
                    onChange={handleChange}
                    placeholder="Nomor rekening"
                    aria-label="Nomor rekening"
                    className={inputClass}
                    required
                  />
                </div>
                <span className="mt-2 block text-sm text-neutral-600">Tujuan pencairan dana renovasi.</span>
              </div>

              {error && <ErrorText>{error}</ErrorText>}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 rounded border border-neutral-300 px-4 py-3.5 font-semibold text-neutral-800 hover:bg-neutral-50"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !isStep2Valid}
                  aria-busy={isSubmitting}
                  className={`${primaryClass} flex-2`}
                >
                  {isSubmitting ? "Mendaftarkan" : "Daftarkan masjid"}
                </button>
              </div>
            </>
          )}
        </fieldset>
      </form>
    </div>
  );
}

const inputClass =
  "w-full rounded border border-neutral-300 bg-white px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30";
const primaryClass =
  "rounded bg-hijau px-4 py-3.5 font-semibold text-white hover:bg-papan-tepi disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600";

/** Label di atas isian; hint (opsional) di bawahnya. */
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block font-medium text-neutral-900">{label}</span>
      <span className="mt-2 block">{children}</span>
      {hint && <span className="mt-2 block text-sm text-neutral-600">{hint}</span>}
    </label>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
      {children}
    </p>
  );
}
