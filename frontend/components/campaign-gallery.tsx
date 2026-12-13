"use client";

import Image from "next/image";
import { useState } from "react";
import type { CampaignPhoto } from "@/lib/data";
import { FALLBACK_PHOTO, formatPercent, isBackendPhoto } from "@/lib/campaign-ui";

/**
 * Galeri foto kampanye: foto konteks (Model A) lalu foto kerusakan (Model B).
 * Foto kerusakan menampilkan P(Rusak) per foto pada label dan thumbnail.
 */
export default function CampaignGallery({ photos }: { photos: CampaignPhoto[] }) {
  const gallery = [
    ...photos.filter((p) => p.kind === "context"),
    ...photos.filter((p) => p.kind === "damage"),
  ];
  const [activeIndex, setActiveIndex] = useState(0);
  const active = gallery[Math.min(activeIndex, gallery.length - 1)];
  const src = active?.url ?? FALLBACK_PHOTO;

  return (
    <div className="space-y-3">
      <div className="relative aspect-video w-full rounded-md overflow-hidden bg-neutral-100">
        <Image
          src={src}
          alt={
            active?.kind === "damage"
              ? "Foto close-up kerusakan bangunan masjid"
              : "Foto bangunan masjid"
          }
          fill
          priority
          unoptimized={isBackendPhoto(src)}
          sizes="(max-width: 1024px) 100vw, 65vw"
          className="object-cover object-center"
        />
        {active && (
          <span className="absolute top-3 left-3 rounded bg-white/95 px-2.5 py-1 text-sm font-semibold text-hijau">
            {active.kind === "damage"
              ? `Foto kerusakan, AI: rusak ${formatPercent(active.p_rusak)}`
              : "Foto bangunan masjid"}
          </span>
        )}
      </div>

      {gallery.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {gallery.map((photo, i) => (
            <button
              key={photo.photo_id}
              type="button"
              onClick={() => setActiveIndex(i)}
              aria-label={`Tampilkan foto ${i + 1}`}
              aria-pressed={photo === active}
              className={`relative w-24 h-16 shrink-0 rounded overflow-hidden border-2 transition-colors cursor-pointer ${
                photo === active
                  ? "border-hijau"
                  : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <Image src={photo.url} alt="" fill unoptimized sizes="96px" className="object-cover" />
              {photo.kind === "damage" && photo.p_rusak != null && (
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-white text-[10px] text-center py-0.5">
                  {formatPercent(photo.p_rusak, 0)}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
