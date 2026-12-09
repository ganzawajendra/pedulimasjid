import { apiFetch } from "@/lib/api";
import { getCampaignLedger, type Campaign } from "@/lib/data";
import { coverPhoto, isInflow, ledgerSummary, ledgerTitle } from "@/lib/campaign-ui";
import AuditPortal, { type DirectoryItem, type TrackedTx } from "./audit-portal";

/** Portal audit publik: direktori buku kas semua kampanye publik + pelacakan hash transaksi. */
export default async function AuditPage() {
  let campaigns: Campaign[] = [];
  try {
    campaigns = await apiFetch<Campaign[]>("/campaigns?limit=100", { auth: false });
  } catch (err) {
    console.warn("[AuditPage] gagal memuat kampanye:", err);
  }
  const ledgers = await Promise.all(campaigns.map((c) => getCampaignLedger(String(c.proposal_id))));

  const directory: DirectoryItem[] = [];
  const transactions: TrackedTx[] = [];
  campaigns.forEach((c, i) => {
    const entries = ledgers[i] ?? [];
    const { inflow, outflow } = ledgerSummary(entries);
    const location = c.mosque?.city ?? "-";
    const isValid = c.ledger_integrity?.is_valid ?? true;
    directory.push({
      id: c.proposal_id,
      title: c.title,
      mosqueName: c.mosque?.mosque_name ?? "Masjid",
      location,
      pRusak: c.p_rusak_mean ?? null,
      isValid,
      brokenBlocks: c.ledger_integrity?.broken_blocks ?? 0,
      inflow,
      outflow,
      totalBlocks: entries.length,
      latestHash: entries.at(-1)?.current_hash ?? null,
      imageSrc: coverPhoto(c),
    });
    for (const e of entries) {
      transactions.push({
        hash: e.current_hash,
        blockId: e.ledger_id,
        timestamp: e.timestamp,
        campaignId: c.proposal_id,
        campaignTitle: c.title,
        location,
        amount: e.amount,
        inflow: isInflow(e),
        title: ledgerTitle(e),
        campaignValid: isValid,
      });
    }
  });

  return <AuditPortal directory={directory} transactions={transactions} />;
}
