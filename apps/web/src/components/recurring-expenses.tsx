"use client";

import { EXPENSE_CATEGORIES, formatMoneyInput, parseMoneyInput, QUICK_PAYMENT_METHODS, RECURRING_INTERVALS } from "@qlts/domain";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useState } from "react";

import { type SpaceMemberOption, toOccurredAt } from "@/components/quick-expense-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { RecurringExpenseSummary } from "@/lib/recurring";

type FormValues = {
  title: string;
  amount: number;
  category: string;
  merchantName: string;
  paymentMethod: string;
  paidByUserId: string;
  intervalMonths: number;
  nextDueDate: string;
  endDate: string;
};

type Panel = { id: string; mode: "record" | "edit" } | null;

const selectClassName = "border-input bg-background h-10 w-full rounded-md border px-2.5 text-base shadow-xs md:text-sm";

function formatDay(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("vi-VN");
}

function intervalLabel(months: number) {
  return RECURRING_INTERVALS.find((interval) => interval.months === months)?.label ?? `Mỗi ${months} tháng`;
}

function FormField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid content-start gap-1.5 text-sm font-medium">{label}{children}</label>;
}

function FormButtons({ isPending, submitLabel, onCancel }: { isPending: boolean; submitLabel: string; onCancel: () => void }) {
  return (
    <div className="flex gap-2">
      <Button isDisabled={isPending} type="submit">{isPending ? "Đang lưu..." : submitLabel}</Button>
      <Button isDisabled={isPending} onPress={onCancel} variant="ghost">Hủy</Button>
    </div>
  );
}

function RecurringForm({ item, today, members, currentUserId, isPending, onCancel, onSubmit }: {
  item?: RecurringExpenseSummary;
  today: string;
  members: SpaceMemberOption[];
  currentUserId: string;
  isPending: boolean;
  onCancel: () => void;
  onSubmit: (values: FormValues) => void;
}) {
  const [amountText, setAmountText] = useState(item ? formatMoneyInput(String(Math.round(item.amount))) : "");
  const [error, setError] = useState("");
  const payer = members.some((member) => member.userId === item?.paidByUserId) ? item?.paidByUserId : currentUserId;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = parseMoneyInput(amountText);
    if (Number.isNaN(amount) || amount <= 0) { setError("Hãy nhập số tiền lớn hơn 0, ví dụ 250000 hoặc 250k."); return; }
    setError("");
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    onSubmit({
      title: text("title"), amount, category: text("category"), merchantName: text("merchantName"), paymentMethod: text("paymentMethod"),
      paidByUserId: text("paidByUserId") || currentUserId, intervalMonths: Number(text("intervalMonths")), nextDueDate: text("nextDueDate"), endDate: text("endDate"),
    });
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Nội dung"><Input defaultValue={item?.title} maxLength={200} name="title" placeholder="Ví dụ: Internet, Học phí" required /></FormField>
        <FormField label="Số tiền mỗi kỳ"><Input inputMode="numeric" onChange={(event) => setAmountText(formatMoneyInput(event.target.value))} placeholder="250.000" required value={amountText} /></FormField>
        <FormField label="Nhóm chi">
          <select className={selectClassName} defaultValue={item?.category ?? "Hóa đơn điện nước"} name="category">
            {item && !EXPENSE_CATEGORIES.some((value) => value === item.category) ? <option>{item.category}</option> : null}
            {EXPENSE_CATEGORIES.map((value) => <option key={value}>{value}</option>)}
          </select>
        </FormField>
        <FormField label="Chu kỳ">
          <select className={selectClassName} defaultValue={item?.intervalMonths ?? 1} name="intervalMonths">
            {RECURRING_INTERVALS.map((interval) => <option key={interval.months} value={interval.months}>{interval.label}</option>)}
          </select>
        </FormField>
        <FormField label="Kỳ tới"><Input defaultValue={item?.nextDueDate ?? today} name="nextDueDate" required type="date" /></FormField>
        <FormField label="Kết thúc (không bắt buộc)">
          <Input defaultValue={item?.endDate ?? ""} name="endDate" type="date" />
          <small className="text-muted-foreground font-normal">Dùng cho trả góp hoặc hợp đồng có thời hạn.</small>
        </FormField>
        <FormField label="Nơi nhận tiền"><Input defaultValue={item?.merchantName ?? ""} maxLength={200} name="merchantName" placeholder="Không bắt buộc" /></FormField>
        <FormField label="Thanh toán">
          <select className={selectClassName} defaultValue={item?.paymentMethod ?? ""} name="paymentMethod">
            <option value="">Không ghi</option>
            {QUICK_PAYMENT_METHODS.map((value) => <option key={value}>{value}</option>)}
          </select>
        </FormField>
        {members.length > 1 ? (
          <FormField label="Người chi">
            <select className={selectClassName} defaultValue={payer} name="paidByUserId">
              {members.map((member) => <option key={member.userId} value={member.userId}>{member.displayName}</option>)}
            </select>
          </FormField>
        ) : null}
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <FormButtons isPending={isPending} onCancel={onCancel} submitLabel="Lưu" />
    </form>
  );
}

function RecordForm({ item, today, isPending, onCancel, onSubmit }: {
  item: RecurringExpenseSummary;
  today: string;
  isPending: boolean;
  onCancel: () => void;
  onSubmit: (values: { amount: number; occurredAt: string }) => void;
}) {
  const [amountText, setAmountText] = useState(formatMoneyInput(String(Math.round(item.amount))));
  const [date, setDate] = useState(today);
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = parseMoneyInput(amountText);
    if (Number.isNaN(amount) || amount <= 0) { setError("Hãy nhập số tiền lớn hơn 0."); return; }
    setError("");
    onSubmit({ amount, occurredAt: new Date(toOccurredAt(date, today)).toISOString() });
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Số tiền thực trả"><Input autoFocus inputMode="numeric" onChange={(event) => setAmountText(formatMoneyInput(event.target.value))} required value={amountText} /></FormField>
        <FormField label="Ngày chi"><Input max={today} onChange={(event) => setDate(event.target.value)} required type="date" value={date} /></FormField>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <FormButtons isPending={isPending} onCancel={onCancel} submitLabel="Lưu khoản chi" />
    </form>
  );
}

export function RecurringExpenses({ items, members, currentUserId, canManage, today }: {
  items: RecurringExpenseSummary[];
  members: SpaceMemberOption[];
  currentUserId: string;
  canManage: boolean;
  today: string;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);

  function open(next: Panel, adding = false) {
    setError("");
    setPanel(next);
    setIsAdding(adding);
  }

  async function send(method: "POST" | "PATCH" | "DELETE", path: string, body?: object) {
    setError("");
    setIsPending(true);
    try {
      const response = await fetch(`/api/v1/recurring-expenses${path}`, {
        method,
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setError(result?.message ?? "Không thể lưu khoản chi định kỳ.");
        return;
      }
      open(null);
      router.refresh();
    } catch {
      setError("Không thể kết nối tới hệ thống.");
    } finally {
      setIsPending(false);
    }
  }

  const formProps = { today, members, currentUserId, isPending, onCancel: () => open(null) };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <strong className="text-sm">{items.length} khoản định kỳ</strong>
        {canManage && !isAdding ? <Button isDisabled={isPending} onPress={() => open(null, true)}><Plus />Thêm khoản định kỳ</Button> : null}
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {isAdding ? <Card className="p-4"><RecurringForm {...formProps} onSubmit={(values) => void send("POST", "", values)} /></Card> : null}

      {items.map((item) => (
        <article className="bg-card rounded-xl border p-4 shadow-xs" key={item.id}>
          {panel?.id === item.id && panel.mode === "edit" ? (
            <RecurringForm {...formProps} item={item} onSubmit={(values) => void send("PATCH", `/${item.id}`, values)} />
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold break-words">{item.title}</h2>
                  <p className="text-muted-foreground text-sm">{intervalLabel(item.intervalMonths)} · {item.category}</p>
                  <p className={item.isDue ? "text-sm font-medium text-amber-700" : "text-muted-foreground text-sm"}>
                    {item.label}{item.isFinished ? "" : ` · ${formatDay(item.nextDueDate)}`}
                    {item.endDate ? <span className="text-muted-foreground font-normal"> · đến {formatDay(item.endDate)}</span> : null}
                  </p>
                </div>
                <strong className="shrink-0 text-base font-semibold tabular-nums">{item.amount.toLocaleString("vi-VN")} ₫</strong>
              </div>
              {canManage ? (
                panel?.id === item.id ? (
                  <div className="mt-4 border-t pt-4">
                    <RecordForm isPending={isPending} item={item} onCancel={() => open(null)} onSubmit={(values) => void send("POST", `/${item.id}/record`, { ...values, dueDate: item.nextDueDate })} today={today} />
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.isFinished ? null : (
                      <>
                        <Button aria-label={`Ghi chi ${item.title}`} isDisabled={isPending} onPress={() => open({ id: item.id, mode: "record" })} size="sm" variant={item.isDue ? "default" : "outline"}>Ghi chi</Button>
                        <Button
                          aria-label={`Bỏ qua kỳ này của ${item.title}`}
                          isDisabled={isPending}
                          onPress={() => { if (window.confirm(`Bỏ qua kỳ ${formatDay(item.nextDueDate)} của "${item.title}"? Sẽ không ghi khoản chi nào.`)) void send("POST", `/${item.id}/skip`, { dueDate: item.nextDueDate }); }}
                          size="sm"
                          variant="ghost"
                        >
                          Bỏ qua kỳ này
                        </Button>
                      </>
                    )}
                    <Button aria-label={`Sửa ${item.title}`} isDisabled={isPending} onPress={() => open({ id: item.id, mode: "edit" })} size="sm" variant="ghost">Sửa</Button>
                    <Button
                      aria-label={`Xóa ${item.title}`}
                      isDisabled={isPending}
                      onPress={() => { if (window.confirm(`Xóa khoản định kỳ "${item.title}"? Các khoản chi đã ghi vẫn được giữ.`)) void send("DELETE", `/${item.id}`); }}
                      size="sm"
                      variant="ghost"
                    >
                      Xóa
                    </Button>
                  </div>
                )
              ) : null}
            </>
          )}
        </article>
      ))}
      {items.length === 0 && !isAdding ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-10 text-center text-sm">Chưa có khoản định kỳ nào.</p>
      ) : null}
    </section>
  );
}
