"use client";

import { jakarta } from "@/lib/fonts";

export default function LoginError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className={`${jakarta.className} flex min-h-screen items-center justify-center bg-kertas px-4`}>
      <div className="w-full max-w-sm rounded-md border border-neutral-200 bg-white p-6 text-center">
        <p className="text-neutral-800">Halaman masuk gagal dimuat. Coba muat ulang.</p>
        <button
          onClick={reset}
          className="mt-4 rounded bg-hijau px-4 py-2.5 font-semibold text-white hover:bg-papan-tepi"
        >
          Muat ulang
        </button>
      </div>
    </div>
  );
}
