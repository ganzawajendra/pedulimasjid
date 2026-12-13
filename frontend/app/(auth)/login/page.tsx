import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import Breadcrumb from "@/components/breadcrumb";
import LoginForm from "@/components/login-form";
import { jakarta } from "@/lib/fonts";

export default function LoginPage() {
  return (
    <div className={`${jakarta.className} grid min-h-screen grid-rows-[auto_1fr] lg:grid-cols-[1fr_1.1fr] lg:grid-rows-none`}>
      <aside className="flex flex-col justify-between gap-10 bg-papan px-6 py-6 text-kapur sm:px-10 lg:py-12">
        <Link href="/" aria-label="PeduliMasjid, ke beranda" className="w-fit">
          <Image src="/logo-white.png" alt="PeduliMasjid" width={120} height={68} priority />
        </Link>
        <div className="hidden max-w-md lg:block">
          <p className="text-3xl font-extrabold leading-tight tracking-tight">
            Kelola renovasi masjid Anda di satu tempat.
          </p>
          <p className="mt-4 text-lg leading-relaxed text-kapur/80">
            Ajukan kampanye dengan foto kerusakan, catat pencairan bernota, dan lihat buku kas yang juga dibaca donatur.
          </p>
        </div>
        <p className="hidden text-sm text-kapur/70 lg:block">Donatur tidak perlu akun untuk berdonasi.</p>
      </aside>

      <main className="flex items-center bg-kertas px-6 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <Breadcrumb items={[{ href: "/", label: "Beranda" }]} current="Masuk takmir" />
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">
            Masuk sebagai takmir
          </h1>
          <p className="mt-3 text-lg text-neutral-700">Pakai email dan kata sandi yang Anda daftarkan.</p>
          <div className="mt-8">
            {/* LoginForm memakai useSearchParams, wajib di dalam Suspense agar halaman bisa di-prerender */}
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>
          <p className="mt-8 text-sm text-neutral-600 lg:hidden">Donatur tidak perlu akun untuk berdonasi.</p>
        </div>
      </main>
    </div>
  );
}
