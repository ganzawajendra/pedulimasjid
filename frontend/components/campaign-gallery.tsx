"use client";

import Image from "next/image";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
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
      <div className="relative aspect-video w-full rounded overflow-hidden border border-neutral-200 bg-neutral-900 shadow-sm">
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
          <div className="absolute top-4 left-4 bg-black/70 backdrop-blur-md text-white text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1.5 border border-white/20">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
            <span>
              {active.kind === "damage"
                ? `Foto kerusakan · P(Rusak) ${formatPercent(active.p_rusak)}`
                : "Foto bangunan masjid"}
            </span>
          </div>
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
                  ? "border-neutral-900"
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
