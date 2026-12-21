"use client";

import type { ExpenseSuggestion } from "@qlts/domain";
import { type ComponentProps, useState } from "react";

import { ExpenseForm } from "./expense-form";
import { QuickExpenseForm, type QuickExpenseValues, type SpaceMemberOption } from "./quick-expense-form";

type ExpenseFormProps = ComponentProps<typeof ExpenseForm>;

/** Mở ghi chi nhanh trước; chuyển sang form chi tiết thì mang theo những gì đã nhập. */
export function NewExpenseEntry({ today, yesterday, suggestions, members, currentUserId, assets, catalogItems, defaultOccurredAt }: {
  today: string;
  yesterday: string;
  suggestions: ExpenseSuggestion[];
  members: SpaceMemberOption[];
  currentUserId: string;
  assets: ExpenseFormProps["assets"];
  catalogItems: ExpenseFormProps["catalogItems"];
  defaultOccurredAt: string;
}) {
  const [details, setDetails] = useState<QuickExpenseValues | null>(null);

  if (!details) {
    return <QuickExpenseForm today={today} yesterday={yesterday} currentUserId={currentUserId} members={members} onOpenDetails={setDetails} suggestions={suggestions} />;
  }

  return <ExpenseForm assets={assets} catalogItems={catalogItems} defaultOccurredAt={defaultOccurredAt} members={members} initialValues={{
    title: details.title, occurredAt: details.occurredAt, merchantName: details.merchantName, merchantAddress: "", merchantPhone: "",
    paymentMethod: details.paymentMethod, orderNumber: "", status: "Hoàn tất", discountAmount: 0, feeAmount: 0, actualPaidAmount: "",
    notes: "", paidByUserId: details.paidByUserId,
    items: [{ catalogItemId: "", name: details.title, category: details.category, quantity: 1, unit: "", unitPrice: details.amount, discountAmount: 0, linkedAssetId: "", notes: "" }],
  }} />;
}
