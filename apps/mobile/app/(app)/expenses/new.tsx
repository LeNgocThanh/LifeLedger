import { buildExpenseSuggestions, type ExpenseSuggestion, type ReceiptScanStatus } from "@qlts/domain";
import { useEffect, useState } from "react";

import { ExpenseFormScreen } from "../../../src/components/expense-form-screen";
import { QuickExpenseScreen, type QuickExpenseValues } from "../../../src/components/quick-expense-screen";
import { LoadingScreen } from "../../../src/components/ui";
import { apiFetch } from "../../../src/lib/api";
import { authClient } from "../../../src/lib/auth-client";
import { loadReceiptScanStatus } from "../../../src/lib/receipt";
import { loadActiveSpaceMembers } from "../../../src/lib/space-members";
import type { AssetSummary, CatalogItem, ExpenseTransaction, SpaceMember } from "../../../src/lib/types";

type LoadedData = { assets: AssetSummary[]; catalogItems: CatalogItem[]; suggestions: ExpenseSuggestion[]; members: SpaceMember[]; receiptStatus: ReceiptScanStatus | null };

export default function NewExpenseScreen() {
  const { data: session } = authClient.useSession();
  const [data, setData] = useState<LoadedData | null>(null);
  const [details, setDetails] = useState<QuickExpenseValues | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<AssetSummary[]>("/api/v1/assets"),
      apiFetch<CatalogItem[]>("/api/v1/admin/catalog"),
      // Gợi ý và người chi chỉ giúp nhập nhanh hơn; thiếu thì vẫn ghi được.
      apiFetch<ExpenseTransaction[]>("/api/v1/expenses?limit=100").then(buildExpenseSuggestions).catch(() => []),
      loadActiveSpaceMembers().catch(() => []),
      // Máy chủ cũ hoặc AI chưa cấu hình thì vẫn đính kèm ảnh được, chỉ không tự điền.
      loadReceiptScanStatus().catch(() => null),
    ])
      .then(([assets, catalogItems, suggestions, members, receiptStatus]) => setData({ assets, catalogItems, suggestions, members, receiptStatus }))
      .catch((value) => setError(value instanceof Error ? value.message : "Không thể tải dữ liệu."));
  }, []);

  if (error || !data || !session) return <LoadingScreen error={error} />;
  if (details) return <ExpenseFormScreen assets={data.assets} catalogItems={data.catalogItems} draft={details} members={data.members} />;
  return <QuickExpenseScreen receiptStatus={data.receiptStatus} currentUserId={session.user.id} members={data.members} onOpenDetails={setDetails} suggestions={data.suggestions} />;
}
