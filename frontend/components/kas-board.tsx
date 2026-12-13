import { ShieldAlert, ShieldCheck } from "lucide-react";
import { formatRupiah } from "@/lib/campaign-ui";

type Props = {
  title: string;
  date: string;
  inflow: number;
  outflow: number;
  outflowLabel: string;
  balanceLabel: string;
  /** Hasil verifikasi hash chain; ok = false berarti ada data kas yang diubah. */
  status: { ok: boolean; text: string };
  children?: React.ReactNode;
};

/** Papan laporan kas ala papan pengumuman masjid: masuk, keluar, saldo. */
export default function KasBoard({ title, date, inflow, outflow, outflowLabel, balanceLabel, status, children }: Props) {
  const rows = [
    { label: "Donasi masuk", value: formatRupiah(inflow) },
    { label: outflowLabel, value: formatRupiah(outflow) },
  ];
  const StatusIcon = status.ok ? ShieldCheck : ShieldAlert;

  return (
    <section className="rounded-md border-[6px] border-papan-tepi bg-papan text-kapur p-6 sm:p-8 shadow-[0_18px_40px_-24px_rgba(26,51,41,0.9)]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="text-sm text-kapur/70">{date}</p>
      </div>

      <dl className="mt-6 space-y-3 tabular-nums">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline gap-3">
            <dt className="text-kapur/85">{row.label}</dt>
            <span aria-hidden className="flex-1 border-b border-dotted border-kapur/35 translate-y-[-4px]" />
            <dd className="font-semibold">{row.value}</dd>
          </div>
        ))}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-kapur/30 pt-4">
          <dt className="font-semibold">{balanceLabel}</dt>
          <dd className="text-2xl sm:text-3xl font-extrabold text-kapur-kuning">{formatRupiah(inflow - outflow)}</dd>
        </div>
      </dl>

      <p
        className={`mt-6 flex items-start gap-2 rounded px-3 py-2.5 text-sm ${
          status.ok ? "bg-kapur/10 text-kapur" : "bg-red-100 text-red-900"
        }`}
      >
        <StatusIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{status.text}</span>
      </p>

      {children}
    </section>
  );
}
