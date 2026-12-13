"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import CampaignCard from "@/components/campaign-card";
import { coverPhoto, formatPercent } from "@/lib/campaign-ui";
import { Campaign } from "@/lib/data";
import { jakarta } from "@/lib/fonts";

export default function CampaignView({ campaigns }: { campaigns: Campaign[] }) {
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const shown = campaigns.filter((c) =>
    [c.title, c.mosque?.mosque_name, c.mosque?.city].some((text) => text?.toLowerCase().includes(q)),
  );
  const active = shown.filter((c) => c.status === "active");
  const ended = shown.filter((c) => c.status === "funded");

  return (
    <div className={`${jakarta.className} min-h-screen`}>
      <section className="bg-kertas px-4 sm:px-6 pt-28 pb-10 sm:pt-32">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">Kampanye renovasi</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-neutral-700">
            Setiap kampanye di sini lolos pemeriksaan foto oleh AI, dan buku kasnya bisa Anda periksa.
          </p>
          <label className="relative mt-8 block max-w-xl">
            <span className="sr-only">Cari kampanye</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama masjid, kota, atau judul kampanye"
              className="w-full rounded border border-neutral-300 bg-white py-3 pl-11 pr-4 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30"
            />
          </label>
        </div>
      </section>

      <section className="px-4 sm:px-6 py-12 sm:py-16">
        <div className="mx-auto max-w-6xl">
          {campaigns.length === 0 ? (
            <p className="text-neutral-600">Belum ada kampanye.</p>
          ) : active.length + ended.length === 0 ? (
            <p className="text-neutral-600">Tidak ada kampanye yang cocok dengan &ldquo;{query}&rdquo;.</p>
          ) : (
            <>
              <h2 className="text-xl font-bold text-neutral-900">Sedang menggalang dana</h2>
              {active.length === 0 ? (
                <p className="mt-2 text-neutral-600">
                  {q ? "Tidak ada kampanye berjalan yang cocok." : "Belum ada kampanye yang berjalan."}
                </p>
              ) : (
                <CardGrid campaigns={active} />
              )}

              {ended.length > 0 && (
                <div className="mt-16">
                  <h2 className="text-xl font-bold text-neutral-900">Penggalangan selesai</h2>
                  <p className="mt-2 max-w-2xl text-neutral-700">
                    Donasi sudah ditutup. Pencairan dananya tetap dicatat di buku kas, jadi Anda bisa mengikuti ke
                    mana uangnya dipakai.
                  </p>
                  <CardGrid campaigns={ended} ended />
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function CardGrid({ campaigns, ended = false }: { campaigns: Campaign[]; ended?: boolean }) {
  return (
    <div className="mt-6 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
      {campaigns.map((c) => (
        <CampaignCard
          key={c.proposal_id}
          id={c.proposal_id}
          title={c.title}
          location={c.mosque?.city || "Lokasi tidak tersedia"}
          badgeText={c.p_rusak_mean != null ? `AI: rusak ${formatPercent(c.p_rusak_mean, 0)}` : undefined}
          collectedAmount={c.collected_amount}
          targetAmount={c.target_amount}
          imageSrc={coverPhoto(c)}
          redFlag={c.ledger_integrity?.is_valid === false}
          ended={ended}
        />
      ))}
    </div>
  );
}
