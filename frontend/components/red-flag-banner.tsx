import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import type { LedgerIntegrity } from "@/lib/data";

/** Kampanye diberi red flag bila verifikasi rantai mutasi kasnya gagal. */
export function isRedFlag(integrity: LedgerIntegrity | null | undefined): boolean {
  return integrity?.is_valid === false;
}

/**
 * Peringatan untuk donatur: data mutasi kas kampanye telah diubah di luar aplikasi
 * (terdeteksi oleh verifikasi hash chain). Donasi tetap boleh, tetapi donatur diberi tahu.
 */
export default function RedFlagBanner({
  integrity,
  campaignId,
  compact = false,
  showAuditLink = true,
}: {
  integrity: LedgerIntegrity | null | undefined;
  campaignId: number;
  compact?: boolean;
  showAuditLink?: boolean;
}) {
  if (!isRedFlag(integrity)) return null;
  const first = integrity?.first_broken_block;
  return (
    <div role="alert" className="bg-red-50 border border-red-300 rounded-xl p-4 flex items-start gap-3 text-red-900">
      <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
      <div className="space-y-1 text-xs sm:text-sm">
        <p className="font-bold">Red flag: integritas buku kas kampanye ini tidak utuh</p>
        {!compact && (
          <p className="text-xs leading-relaxed text-red-800">
            Verifikasi hash chain menemukan {integrity?.broken_blocks} blok mutasi kas yang tidak cocok
            {first ? `, mulai blok #${String(first).padStart(3, "0")}` : ""}. Artinya data mutasi kas (nominal,
            waktu, nama donatur, uraian, nota, atau urutan transaksi) telah diubah di luar aplikasi. Pertimbangkan hal ini sebelum
            berdonasi.
          </p>
        )}
        {showAuditLink && (
          <Link href={`/audit/${campaignId}`} className="inline-block text-xs font-semibold underline hover:text-red-700">
            Lihat detail audit
          </Link>
        )}
      </div>
    </div>
  );
}
