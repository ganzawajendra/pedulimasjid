import Image from "next/image";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { formatRupiah } from "@/lib/campaign-ui";

export interface CampaignCardProps {
  id: string | number;
  imageSrc: string;
  badgeText?: string;
  title: string;
  location?: string;
  collectedAmount: number;
  targetAmount: number;
  /** Verifikasi hash chain kampanye ini gagal (data mutasi kas diubah). */
  redFlag?: boolean;
  /** Penggalangan selesai: donasi ditutup, buku kas tetap bisa dibuka. */
  ended?: boolean;
}

export default function CampaignCard({
  id,
  imageSrc,
  badgeText,
  title,
  location,
  collectedAmount,
  targetAmount,
  redFlag = false,
  ended = false,
}: CampaignCardProps) {
  const percentage = targetAmount > 0 ? Math.min(100, Math.round((collectedAmount / targetAmount) * 100)) : 0;

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-md border bg-white ${
        redFlag ? "border-red-400 ring-1 ring-red-300" : "border-neutral-200"
      }`}
    >
      <div className="relative h-48 w-full bg-neutral-100">
        <Image
          src={imageSrc}
          alt={title}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          unoptimized={imageSrc.startsWith("/uploads/")}
          className="object-cover object-center"
        />
        {badgeText && (
          <span className="absolute left-3 top-3 rounded bg-white/95 px-2.5 py-1 text-sm font-semibold text-hijau">
            {badgeText}
          </span>
        )}
        {redFlag && (
          <p className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-red-600 px-3 py-1.5 text-sm font-semibold text-white">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            Buku kas tidak utuh
          </p>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        {location && <p className="text-sm text-neutral-500">{location}</p>}
        <h3 className="mt-1 text-lg font-bold leading-snug text-neutral-900 line-clamp-2">
          <Link href={`/campaigns/${id}`} className="hover:underline underline-offset-4">
            {title}
          </Link>
        </h3>

        <div className="mt-auto pt-5">
          <div className="h-2 overflow-hidden rounded-full bg-neutral-200">
            <div className="h-full bg-hijau" style={{ width: `${percentage}%` }} />
          </div>
          <p className="mt-2 text-sm text-neutral-600 tabular-nums">
            <span className="font-semibold text-neutral-900">{formatRupiah(collectedAmount)}</span> dari{" "}
            {formatRupiah(targetAmount)}
          </p>
          {ended && <p className="mt-1 text-sm text-neutral-600">Penggalangan selesai, donasi ditutup.</p>}

          <div className="mt-4 flex gap-2">
            {!ended && (
              <Link
                href={`/campaigns/${id}/donate`}
                className="flex-1 rounded bg-hijau px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-papan-tepi"
              >
                Donasi
              </Link>
            )}
            <Link
              href={`/audit/${id}`}
              className="flex-1 rounded border border-neutral-300 px-3 py-2.5 text-center text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
            >
              Buku kas
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
