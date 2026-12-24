"use client";

import { buildReceiptDetailedDraft, type ExpenseSuggestion, type ReceiptScanStatus } from "@qlts/domain";
import { type ComponentProps, useState } from "react";

import { ExpenseForm } from "./expense-form";
import { QuickExpenseForm, type QuickExpenseValues, type SpaceMemberOption } from "./quick-expense-form";

type ExpenseFormProps = ComponentProps<typeof ExpenseForm>;

/** Mở ghi chi nhanh trước; chuyển sang form chi tiết thì mang theo những gì đã nhập. */
export function NewExpenseEntry({ today, yesterday, suggestions, members, currentUserId, assets, catalogItems, defaultOccurredAt, receiptStatus }: {
  today: string;
  yesterday: string;
  suggestions: ExpenseSuggestion[];
  members: SpaceMemberOption[];
  currentUserId: string;
  assets: ExpenseFormProps["assets"];
  catalogItems: ExpenseFormProps["catalogItems"];
  defaultOccurredAt: string;
  receiptStatus: ReceiptScanStatus | null;
}) {
  const [details, setDetails] = useState<QuickExpenseValues | null>(null);

  if (!details) {
    return <QuickExpenseForm receiptStatus={receiptStatus} today={today} yesterday={yesterday} currentUserId={currentUserId} members={members} onOpenDetails={setDetails} suggestions={suggestions} />;
  }

  const receiptDraft = details.splitLines && details.receipt?.readable ? buildReceiptDetailedDraft(details.receipt) : null;
  const items = receiptDraft
    ? receiptDraft.items.map((item) => ({ catalogItemId: "", unit: "", linkedAssetId: "", notes: "", ...item }))
    : [{ catalogItemId: "", name: details.title, category: details.category, quantity: 1, unit: "", unitPrice: details.amount, discountAmount: 0, linkedAssetId: "", notes: "" }];

  return <ExpenseForm assets={assets} attachment={details.receiptImage} catalogItems={catalogItems} defaultOccurredAt={defaultOccurredAt} members={members} initialValues={{
    title: details.title, occurredAt: details.occurredAt, merchantName: details.merchantName, merchantAddress: details.merchantAddress, merchantPhone: "",
    paymentMethod: details.paymentMethod, orderNumber: details.orderNumber, status: "Hoàn tất",
    discountAmount: receiptDraft?.discountAmount ?? 0, feeAmount: receiptDraft?.feeAmount ?? 0, actualPaidAmount: receiptDraft?.actualPaidAmount ?? "",
    notes: "", paidByUserId: details.paidByUserId, items,
  }} />;
}
