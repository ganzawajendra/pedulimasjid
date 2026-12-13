import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Jejak halaman: setiap tingkat bisa diklik untuk kembali, halaman sekarang tidak. */
export default function Breadcrumb({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-neutral-600">
        {items.map((item) => (
          <li key={item.href} className="flex items-center gap-1.5">
            <Link href={item.href} className="font-medium text-hijau underline-offset-4 hover:underline">
              {item.label}
            </Link>
            <ChevronRight aria-hidden className="h-4 w-4 text-neutral-400" />
          </li>
        ))}
        <li aria-current="page" className="max-w-full truncate text-neutral-700">
          {current}
        </li>
      </ol>
    </nav>
  );
}
