import { getAllMyCampaigns, getMyTransactionLedger } from "@/lib/data";
import { balanceByCampaign } from "@/lib/campaign-ui";
import ExpenseForm, { type ExpenseCampaignOption } from "./expense-form";

export default async function ExpensesNewPage({
  searchParams,
}: {
  searchParams: Promise<{ campaign?: string }>;
}) {
  const { campaign } = await searchParams;
  const [campaigns, ledger] = await Promise.all([getAllMyCampaigns(), getMyTransactionLedger()]);
  const balances = balanceByCampaign(ledger);

  // Hanya kampanye yang lolos verifikasi (aktif / dana terpenuhi) yang punya kas untuk dicairkan
  const options: ExpenseCampaignOption[] = campaigns
    .filter((c) => c.status === "active" || c.status === "funded")
    .map((c) => ({
      id: c.proposal_id,
      title: c.title,
      mosqueName: c.mosque?.mosque_name ?? null,
      balance: balances.get(c.proposal_id) ?? 0,
    }));

  const requested = Number(campaign);
  const initialId = options.some((o) => o.id === requested) ? requested : options[0]?.id ?? null;

  return <ExpenseForm campaigns={options} initialCampaignId={initialId} />;
}
