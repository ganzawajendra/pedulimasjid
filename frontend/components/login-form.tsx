"use client";

import { useActionState, useState, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { loginAction } from "@/app/(auth)/actions";

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, null);
  const [showPassword, setShowPassword] = useState(false);
  const searchParams = useSearchParams();
  // Simpan email terakhir agar tidak hilang setelah React 19 mereset form
  const lastEmailRef = useRef("");

  return (
    <form
      action={(formData) => {
        lastEmailRef.current = String(formData.get("email") ?? "");
        formAction(formData);
      }}
      className="space-y-5"
    >
      <div>
        <label htmlFor="email" className="block font-medium text-neutral-900">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          autoFocus
          defaultValue={lastEmailRef.current}
          placeholder="nama@email.com"
          className="mt-2 w-full rounded border border-neutral-300 bg-white px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30"
        />
      </div>

      <div>
        <label htmlFor="password" className="block font-medium text-neutral-900">
          Kata sandi
        </label>
        <div className="relative mt-2">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            autoComplete="current-password"
            placeholder="Masukkan kata sandi"
            className="w-full rounded border border-neutral-300 bg-white px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30 pr-12"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-500 hover:text-neutral-900"
            aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      {state?.error && (
        <p role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded bg-hijau px-4 py-3.5 font-semibold text-white hover:bg-papan-tepi disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600"
      >
        {pending ? "Memeriksa akun" : "Masuk"}
      </button>

      <p className="text-neutral-700">
        Belum punya akun?{" "}
        <Link href="/#daftar-takmir" className="font-semibold text-hijau underline underline-offset-4">
          Daftarkan masjid
        </Link>
      </p>
    </form>
  );
}
