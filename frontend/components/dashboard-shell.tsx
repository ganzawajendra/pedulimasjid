"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, Building2, FilePlus2, LayoutDashboard, LogOut, Menu, Receipt, X } from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { jakarta } from "@/lib/fonts";

type Props = {
  full_name: string;
  mosque_name: string;
  mosque_city: string;
  /** Buku kas kampanye berjalan / terakhir milik takmir; portal audit bila belum ada. */
  ledger_href: string;
  children: React.ReactNode;
};

type NavItem = { name: string; href: string; icon: typeof LayoutDashboard; match: (path: string) => boolean };

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join("");
}

export default function DashboardShell({ full_name, mosque_name, mosque_city, ledger_href, children }: Props) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const nav: NavItem[] = [
    { name: "Ringkasan", href: "/dashboard", icon: LayoutDashboard, match: (p) => p === "/dashboard" },
    { name: "Ajukan renovasi", href: "/dashboard/campaigns/new", icon: FilePlus2, match: (p) => p.startsWith("/dashboard/campaigns/new") },
    { name: "Catat pencairan", href: "/dashboard/expenses/new", icon: Receipt, match: (p) => p.startsWith("/dashboard/expenses") },
    {
      name: "Masjid & kampanye",
      href: "/dashboard/mosques/me",
      icon: Building2,
      match: (p) => p.startsWith("/dashboard/mosques") || p.startsWith("/dashboard/campaigns/mine"),
    },
    { name: "Buku kas", href: ledger_href, icon: BookOpenCheck, match: (p) => p.startsWith("/audit") },
  ];

  return (
    <div className={`${jakarta.className} flex min-h-screen bg-kertas`}>
      {menuOpen && (
        <div aria-hidden className="fixed inset-0 z-40 bg-papan-tepi/60 lg:hidden" onClick={() => setMenuOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-papan text-kapur transition-transform duration-200 lg:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-kapur/15 px-6">
          <Link href="/" aria-label="Beranda PeduliMasjid">
            <Image src="/logo-white.png" width={96} height={54} alt="PeduliMasjid" className="h-auto w-24" priority />
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Tutup menu"
            className="rounded p-1.5 text-kapur/80 hover:bg-kapur/10 hover:text-kapur lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Menu takmir" className="flex-1 space-y-1 px-3 py-6">
          {nav.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded px-3 py-2.5 font-medium ${
                  active ? "bg-kapur text-papan-tepi" : "text-kapur/85 hover:bg-kapur/10 hover:text-kapur"
                }`}
              >
                <Icon aria-hidden className="h-4 w-4 shrink-0" />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-kapur/15 p-3">
          <button
            type="button"
            onClick={logoutAction}
            className="flex w-full items-center gap-3 rounded px-3 py-2.5 font-medium text-kapur/85 hover:bg-kapur/10 hover:text-kapur"
          >
            <LogOut aria-hidden className="h-4 w-4 shrink-0" />
            Keluar
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-neutral-200 bg-white px-4 sm:px-6 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka menu"
              className="rounded p-2 text-neutral-700 hover:bg-neutral-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-bold leading-tight text-neutral-900">{mosque_name}</p>
              <p className="truncate text-sm text-neutral-600">{mosque_city}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-right leading-tight sm:block">
              <span className="block font-semibold text-neutral-900">{full_name}</span>
              <span className="block text-sm text-neutral-600">Takmir</span>
            </span>
            <span
              aria-hidden
              className="flex h-9 w-9 items-center justify-center rounded-full bg-hijau text-sm font-bold text-white"
            >
              {initials(full_name)}
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}
