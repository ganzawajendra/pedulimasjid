"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import Breadcrumb from "@/components/breadcrumb";
import RedFlagBanner, { isRedFlag } from "@/components/red-flag-banner";
import { Campaign } from "@/lib/data";
import { coverPhoto, formatRupiah, isBackendPhoto } from "@/lib/campaign-ui";
import { jakarta } from "@/lib/fonts";
import { createDonationAction } from "./actions";

const MIN_AMOUNT = 10000;
const PRESET_AMOUNTS = [25000, 50000, 100000, 250000, 500000, 1000000];

// id tetap sama dengan data lama karena payment_method ikut tercatat di buku kas.
const PAYMENT_METHODS = [
  { id: "qris", name: "QRIS", description: "GoPay, OVO, DANA, ShopeePay, atau m-banking" },
  { id: "va_bsi", name: "BSI Virtual Account", description: "Bank Syariah Indonesia" },
  { id: "va_bca", name: "BCA Virtual Account", description: "Bank Central Asia" },
  { id: "va_mandiri", name: "Mandiri Virtual Account", description: "Bank Mandiri" },
  { id: "va_bri", name: "BRI Virtual Account", description: "Bank Rakyat Indonesia" },
  { id: "manual_bsi", name: "Transfer manual ke BSI", description: "Ke rekening takmir masjid" },
];

const inputClass =
  "w-full rounded border border-neutral-300 bg-white px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:border-hijau focus:outline-2 focus:outline-hijau/30 disabled:bg-neutral-100 disabled:text-neutral-500";

export default function DonateView({ campaign }: { campaign: Campaign }) {
  const router = useRouter();
  const id = campaign.proposal_id;

  const [amountText, setAmountText] = useState("100000");
  const [donorName, setDonorName] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("qris");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Kampanye red flag: donatur wajib menyatakan sudah membaca peringatan.
  const redFlag = isRedFlag(campaign.ledger_integrity);
  const [riskAccepted, setRiskAccepted] = useState(false);

  const amount = Number(amountText) || 0;
  const amountValid = amount >= MIN_AMOUNT;
  const canDonate = amountValid && (!redFlag || riskAccepted) && !submitting;
  const percentage =
    campaign.target_amount > 0 ? Math.min(100, Math.round((campaign.collected_amount / campaign.target_amount) * 100)) : 0;
  const cover = coverPhoto(campaign);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDonate) return;
    if (!isAnonymous && !donorName.trim()) {
      setError("Isi nama Anda, atau centang “Donasi sebagai Hamba Allah”.");
      return;
    }
    setError(null);
    setSubmitting(true);
    const result = await createDonationAction({
      proposal_id: id,
      amount,
      donor_name: isAnonymous ? "Hamba Allah" : donorName.trim(),
      is_anonymous: isAnonymous,
      donor_contact: contact.trim() || null,
      donor_message: message.trim() || null,
      payment_method: paymentMethod,
    });
    if (!result.ok) {
      setError(result.error);
      setSubmitting(false);
      return;
    }
    // Halaman detail menampilkan notifikasi berdasarkan blok yang baru tercatat.
    router.push(`/campaigns/${id}?donasi=${result.data.ledger_id}`);
  };

  return (
    <div className={`${jakarta.className} min-h-screen`}>
      <section className="bg-kertas px-4 sm:px-6 pt-28 pb-10 sm:pt-32">
        <div className="mx-auto max-w-6xl">
          <Breadcrumb
            items={[
              { href: "/", label: "Beranda" },
              { href: "/campaigns", label: "Kampanye" },
              { href: `/campaigns/${id}`, label: campaign.title },
            ]}
            current="Donasi"
          />
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">Beri donasi</h1>
          <p className="mt-3 text-lg text-neutral-700">
            Untuk {campaign.title}
            {campaign.mosque && `, ${[campaign.mosque.mosque_name, campaign.mosque.city].filter(Boolean).join(", ")}`}.
          </p>
        </div>
      </section>

      <form onSubmit={submit} className="px-4 sm:px-6 py-10 sm:py-14">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          <div className="min-w-0 space-y-12">
            <fieldset>
              <legend className="text-2xl font-bold tracking-tight text-neutral-900">Nominal</legend>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {PRESET_AMOUNTS.map((preset) => {
                  const selected = amount === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setAmountText(String(preset))}
                      className={`rounded border px-4 py-3 font-semibold tabular-nums ${
                        selected
                          ? "border-hijau bg-hijau text-white"
                          : "border-neutral-300 bg-white text-neutral-900 hover:border-hijau"
                      }`}
                    >
                      {formatRupiah(preset)}
                    </button>
                  );
                })}
              </div>
              <label htmlFor="amount" className="mt-6 block font-medium text-neutral-900">
                Nominal lain
              </label>
              <div className="relative mt-2">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-neutral-500">
                  Rp
                </span>
                <input
                  id="amount"
                  inputMode="numeric"
                  value={amountText ? Number(amountText).toLocaleString("id-ID") : ""}
                  onChange={(e) => setAmountText(e.target.value.replace(/\D/g, ""))}
                  placeholder="0"
                  aria-describedby="amount-hint"
                  aria-invalid={!!amountText && !amountValid}
                  className={`${inputClass} pl-12 text-lg font-semibold tabular-nums ${
                    amountText && !amountValid ? "border-red-500" : ""
                  }`}
                />
              </div>
              <p id="amount-hint" className={`mt-2 text-sm ${amountText && !amountValid ? "text-red-700" : "text-neutral-600"}`}>
                Minimal {formatRupiah(MIN_AMOUNT)}.
              </p>
            </fieldset>

            <fieldset>
              <legend className="text-2xl font-bold tracking-tight text-neutral-900">Data donatur</legend>
              <div className="mt-5 space-y-5">
                <div>
                  <label htmlFor="donorName" className="block font-medium text-neutral-900">
                    Nama
                  </label>
                  <input
                    id="donorName"
                    value={isAnonymous ? "Hamba Allah" : donorName}
                    disabled={isAnonymous}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder="Nama Anda"
                    autoComplete="name"
                    className={`${inputClass} mt-2`}
                  />
                  <label className="mt-3 flex items-center gap-2.5 text-neutral-700">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(e) => setIsAnonymous(e.target.checked)}
                      className="h-4 w-4 accent-hijau"
                    />
                    Donasi sebagai Hamba Allah
                  </label>
                </div>
                <div>
                  <label htmlFor="contact" className="block font-medium text-neutral-900">
                    Email atau nomor WhatsApp <span className="font-normal text-neutral-500">(opsional)</span>
                  </label>
                  <input
                    id="contact"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="nama@email.com atau 0812…"
                    className={`${inputClass} mt-2`}
                  />
                  <p className="mt-2 text-sm text-neutral-600">Hanya terlihat oleh takmir, tidak tampil di buku kas publik.</p>
                </div>
                <div>
                  <label htmlFor="message" className="block font-medium text-neutral-900">
                    Doa atau pesan <span className="font-normal text-neutral-500">(opsional)</span>
                  </label>
                  <textarea
                    id="message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Semoga renovasinya lancar…"
                    className={`${inputClass} mt-2 resize-none`}
                  />
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-2xl font-bold tracking-tight text-neutral-900">Metode pembayaran</legend>
              <div className="mt-5 divide-y divide-neutral-200 rounded-md border border-neutral-200 bg-white">
                {PAYMENT_METHODS.map((method) => (
                  <label
                    key={method.id}
                    className={`flex cursor-pointer items-center gap-3 px-4 py-3.5 ${
                      paymentMethod === method.id ? "bg-hijau/5" : "hover:bg-neutral-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={method.id}
                      checked={paymentMethod === method.id}
                      onChange={() => setPaymentMethod(method.id)}
                      className="h-4 w-4 accent-hijau"
                    />
                    <span>
                      <span className="block font-medium text-neutral-900">{method.name}</span>
                      <span className="block text-sm text-neutral-600">{method.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24">
            <section className="overflow-hidden rounded-md border border-neutral-200 bg-white">
              <div className="relative h-36 bg-neutral-100">
                <Image src={cover} alt="" fill unoptimized={isBackendPhoto(cover)} sizes="(max-width: 1024px) 100vw, 33vw" className="object-cover" />
              </div>
              <div className="p-6">
                <h2 className="font-bold leading-snug text-neutral-900">{campaign.title}</h2>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-neutral-200">
                  <div className="h-full bg-hijau" style={{ width: `${percentage}%` }} />
                </div>
                <p className="mt-2 text-sm text-neutral-600 tabular-nums">
                  <span className="font-semibold text-neutral-900">{formatRupiah(campaign.collected_amount)}</span> dari{" "}
                  {formatRupiah(campaign.target_amount)}
                </p>

                <dl className="mt-6 space-y-2 border-t border-neutral-200 pt-5">
                  <div className="flex justify-between gap-4">
                    <dt className="text-neutral-600">Donasi Anda</dt>
                    <dd className="font-bold text-neutral-900 tabular-nums">{formatRupiah(amount)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-neutral-600">Metode</dt>
                    <dd className="text-right text-neutral-900">
                      {PAYMENT_METHODS.find((m) => m.id === paymentMethod)?.name}
                    </dd>
                  </div>
                </dl>

                {redFlag && (
                  <div className="mt-6 space-y-3">
                    <RedFlagBanner integrity={campaign.ledger_integrity} campaignId={id} />
                    <label className="flex items-start gap-2.5 text-sm text-neutral-800">
                      <input
                        type="checkbox"
                        checked={riskAccepted}
                        onChange={(e) => setRiskAccepted(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-red-600"
                      />
                      Saya sudah membaca peringatan di atas dan tetap ingin berdonasi.
                    </label>
                  </div>
                )}

                {error && (
                  <p role="alert" className="mt-6 rounded border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!canDonate}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded bg-hijau px-4 py-3.5 font-semibold text-white hover:bg-papan-tepi disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600"
                >
                  {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
                  {submitting ? "Mencatat donasi" : amountValid ? `Donasi ${formatRupiah(amount)}` : "Isi nominal donasi"}
                </button>
                <p className="mt-3 text-sm text-neutral-600">
                  Donasi langsung tercatat di buku kas kampanye ini dan bisa dicek siapa saja.
                </p>
              </div>
            </section>
          </aside>
        </div>
      </form>
    </div>
  );
}
