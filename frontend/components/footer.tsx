import Image from "next/image";
import Link from "next/link";
import { jakarta } from "@/lib/fonts";

const LINKS = [
  { href: "/campaigns", label: "Kampanye" },
  { href: "/#how-it-works", label: "Cara kerja" },
  { href: "/audit", label: "Audit" },
  { href: "/#daftar-takmir", label: "Daftarkan masjid" },
  { href: "/login", label: "Masuk takmir" },
];

export default function Footer() {
  return (
    <footer className={`${jakarta.className} relative z-[60] bg-papan-tepi text-kapur`}>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr]">
        <div className="max-w-md">
          <Link href="/" aria-label="PeduliMasjid, ke beranda" className="-ml-[17px] inline-block">
            <Image src="/logo-white.png" alt="PeduliMasjid" width={120} height={68} />
          </Link>
          <p className="mt-4 leading-relaxed text-kapur/80">
            Donasi renovasi masjid dengan buku kas terbuka. Foto kerusakan diperiksa model CNN, dan setiap donasi
            serta pencairan dirangkai dengan hash SHA-256 sehingga perubahan catatan langsung terlihat.
          </p>
        </div>

        <nav aria-label="Tautan footer">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-3">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-kapur/90 underline-offset-4 hover:text-white hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-kapur/15">
        <p className="mx-auto max-w-6xl px-4 py-5 text-sm text-kapur/60 sm:px-6">
          © 2026 PeduliMasjid. Dibuat untuk penelitian skripsi tentang CNN dan cryptographic hash chain.
        </p>
      </div>
    </footer>
  );
}
