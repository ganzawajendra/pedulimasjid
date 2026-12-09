"use client";

import { useActionState } from "react";
import { Building2, Loader2 } from "lucide-react";
import { createMosqueAction, type CreateMosqueState } from "./actions";

const FIELDS = [
  { name: "mosque_name", label: "Nama Rumah Ibadah", placeholder: "contoh: Masjid Jami' Baiturrahman" },
  { name: "city", label: "Kabupaten / Kota", placeholder: "contoh: Kab. Sleman, D.I. Yogyakarta" },
  { name: "address", label: "Alamat Lengkap", placeholder: "contoh: Jl. Kaliurang Km 5 No. 12" },
  { name: "bank_account_number", label: "Nomor Rekening Masjid", placeholder: "contoh: 1234567890" },
] as const;

const initialState: CreateMosqueState = { error: null };

export default function CreateMosqueForm() {
  const [state, formAction, pending] = useActionState(createMosqueAction, initialState);
  return (
    <form action={formAction} className="max-w-xl mx-auto my-8 bg-white border border-neutral-200 rounded-2xl p-6 space-y-5 shadow-xs">
      <div className="flex items-center gap-2">
        <Building2 className="w-5 h-5 text-emerald-600" />
        <h1 className="text-base font-bold text-neutral-900">Daftarkan Masjid</h1>
      </div>
      {FIELDS.map((f) => (
        <div key={f.name}>
          <label htmlFor={f.name} className="block text-xs font-semibold text-neutral-800 mb-1">
            {f.label} <span className="text-red-500">*</span>
          </label>
          <input
            id={f.name}
            name={f.name}
            type="text"
            required
            placeholder={f.placeholder}
            className="w-full px-3.5 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
      ))}
      {state.error && (
        <p role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-medium">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full py-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-2"
      >
        {pending && <Loader2 className="w-4 h-4 animate-spin" />}
        {pending ? "Menyimpan..." : "Simpan Data Masjid"}
      </button>
    </form>
  );
}
