"use client";

import { useActionState } from "react";
import Breadcrumb from "@/components/breadcrumb";
import { jakarta } from "@/lib/fonts";
import { createMosqueAction, type CreateMosqueState } from "./actions";

const FIELDS = [
  { name: "mosque_name", label: "Nama masjid", placeholder: "Masjid Jami' Baiturrahman" },
  { name: "city", label: "Kabupaten atau kota", placeholder: "Kab. Sleman, D.I. Yogyakarta" },
  { name: "address", label: "Alamat lengkap", placeholder: "Jl. Kaliurang Km 5 No. 12" },
  {
    name: "bank_account_number",
    label: "Nomor rekening masjid",
    placeholder: "1234567890",
    hint: "Rekening atas nama masjid, tempat dana donasi disalurkan.",
  },
] as const;

const initialState: CreateMosqueState = { error: null };

export default function CreateMosqueForm() {
  const [state, formAction, pending] = useActionState(createMosqueAction, initialState);
  return (
    <div className={`${jakarta.className} mx-auto max-w-2xl space-y-8`}>
      <header className="space-y-3">
        <Breadcrumb items={[{ href: "/dashboard", label: "Dashboard" }]} current="Daftarkan masjid" />
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">Daftarkan masjid</h1>
        <p className="text-neutral-700">Data ini tampil di setiap kampanye agar donatur tahu masjid mana yang dibantu.</p>
      </header>

      <form action={formAction} className="space-y-5 rounded-md border border-neutral-200 bg-white p-6 sm:p-8">
        {FIELDS.map((f) => (
          <div key={f.name}>
            <label htmlFor={f.name} className="block font-medium text-neutral-900">
              {f.label}
            </label>
            <input
              id={f.name}
              name={f.name}
              type="text"
              required
              inputMode={f.name === "bank_account_number" ? "numeric" : undefined}
              placeholder={f.placeholder}
              className="mt-2 w-full rounded border border-neutral-300 bg-white px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30"
            />
            {"hint" in f && <p className="mt-2 text-sm text-neutral-600">{f.hint}</p>}
          </div>
        ))}

        {state.error && (
          <p role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="w-full rounded bg-hijau px-5 py-3 font-semibold text-white hover:bg-papan-tepi disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600"
        >
          {pending ? "Menyimpan" : "Simpan data masjid"}
        </button>
      </form>
    </div>
  );
}
