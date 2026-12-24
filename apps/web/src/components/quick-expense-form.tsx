"use client";

import {
  buildQuickExpenseInput,
  EXPENSE_CATEGORIES,
  type ExpenseSuggestion,
  formatMoneyInput,
  parseMoneyInput,
  QUICK_PAYMENT_METHODS,
  type ReceiptScan,
  type ReceiptScanStatus,
} from "@qlts/domain";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { attachExpenseImage } from "@/lib/receipt-image";

import { type ReceiptCapture, ReceiptScanButton } from "./receipt-scan-button";

export type SpaceMemberOption = { userId: string; displayName: string };

export type QuickExpenseValues = {
  title: string;
  amount: number;
  category: string;
  occurredAt: string;
  merchantName: string;
  paymentMethod: string;
  paidByUserId: string;
  merchantAddress: string;
  orderNumber: string;
  /** Kết quả AI đọc hóa đơn, nếu có. */
  receipt: ReceiptScan | null;
  /** Tách theo từng dòng hàng trên hóa đơn khi mở form chi tiết. */
  splitLines: boolean;
  /** Ảnh hóa đơn sẽ đính kèm sau khi lưu. */
  receiptImage: Blob | null;
};

const moneyFormatter = new Intl.NumberFormat("vi-VN");

function toLocalDateTime(date: Date) {
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return `${day}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/**
 * Giờ trên hóa đơn được ưu tiên. Nếu không có: hôm nay ghi đúng giờ hiện tại,
 * ngày khác ghi 12 giờ trưa để không lệch sang ngày bên cạnh.
 */
export function toOccurredAt(date: string, today: string, time = "") {
  if (time) return `${date}T${time}`;
  return date === today ? toLocalDateTime(new Date()) : `${date}T12:00`;
}

export function QuickExpenseForm({ today, yesterday, suggestions, members, currentUserId, receiptStatus, onOpenDetails }: {
  today: string;
  yesterday: string;
  suggestions: ExpenseSuggestion[];
  members: SpaceMemberOption[];
  currentUserId: string;
  receiptStatus: ReceiptScanStatus | null;
  onOpenDetails: (values: QuickExpenseValues) => void;
}) {
  const router = useRouter();
  const [amountText, setAmountText] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [merchantAddress, setMerchantAddress] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [capture, setCapture] = useState<ReceiptCapture | null>(null);
  const [keepImage, setKeepImage] = useState(true);
  const [merchantName, setMerchantName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paidByUserId, setPaidByUserId] = useState(currentUserId);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function currentValues(): QuickExpenseValues {
    const amount = parseMoneyInput(amountText);
    return {
      title, amount: Number.isNaN(amount) ? 0 : amount, category: category || "Khác", occurredAt: toOccurredAt(date, today, time),
      merchantName, paymentMethod, paidByUserId, merchantAddress, orderNumber,
      receipt: capture?.scan ?? null, splitLines: false, receiptImage: keepImage ? capture?.image ?? null : null,
    };
  }

  function chooseDate(value: string) {
    setDate(value);
    setTime("");
  }

  function applyReceipt(next: ReceiptCapture) {
    setCapture(next);
    const scan = next.scan;
    if (!scan?.readable) return;
    setAmountText(formatMoneyInput(String(scan.total)));
    if (scan.title) setTitle(scan.title);
    setCategory(scan.category);
    if (scan.date) { setDate(scan.date); setTime(scan.time); }
    setMerchantName(scan.merchantName);
    setMerchantAddress(scan.merchantAddress);
    setOrderNumber(scan.orderNumber);
    if (scan.paymentMethod) setPaymentMethod(scan.paymentMethod);
  }

  function applySuggestion(suggestion: ExpenseSuggestion) {
    setTitle(suggestion.title);
    setAmountText(formatMoneyInput(String(suggestion.amount)));
    setCategory(suggestion.category);
    setMerchantName(suggestion.merchantName);
    setPaymentMethod(suggestion.paymentMethod);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const amount = parseMoneyInput(amountText);
    if (Number.isNaN(amount) || amount <= 0) { setError("Hãy nhập số tiền lớn hơn 0, ví dụ 35000 hoặc 35k."); return; }
    if (!title.trim()) { setError("Hãy nhập nội dung khoản chi."); return; }
    if (!category) { setError("Hãy chọn nhóm chi."); return; }
    if (!date) { setError("Hãy chọn ngày chi."); return; }
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/v1/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildQuickExpenseInput({
          title, amount, category, merchantName, paymentMethod, paidByUserId, merchantAddress, orderNumber,
          occurredAt: new Date(toOccurredAt(date, today, time)).toISOString(),
        })),
      });
      const result = await response.json();
      if (!response.ok) { setError(result.message ?? "Không thể lưu khoản chi."); return; }
      if (keepImage && capture?.image) {
        const uploadError = await attachExpenseImage(result.data.id, capture.image, capture.scan?.paymentMethod === "Chuyển khoản" && !capture.scan.items.length ? "Ảnh chuyển khoản" : "Hóa đơn");
        if (uploadError) window.alert(`Đã lưu khoản chi nhưng chưa lưu được ảnh: ${uploadError} Bạn có thể thêm lại ảnh trong trang sửa khoản chi.`);
      }
      router.push("/expenses");
      router.refresh();
    } catch { setError("Không thể kết nối tới hệ thống. Nội dung đã nhập vẫn được giữ lại."); }
    finally { setIsSubmitting(false); }
  }

  return (
    <form className="asset-form" onSubmit={handleSubmit}>
      <section className="form-section quick-expense">
        <ReceiptScanButton keepImage={keepImage} onCaptured={applyReceipt} onCleared={() => setCapture(null)} onKeepImageChange={setKeepImage} status={receiptStatus} />
        {capture?.scan?.readable && capture.scan.items.length > 1 ? (
          <p className="field-warning receipt-split-note">
            Hóa đơn có {capture.scan.items.length} dòng hàng, đang ghi gộp thành một khoản.{" "}
            <button className="text-button" onClick={() => onOpenDetails({ ...currentValues(), splitLines: true })} type="button">Tách theo từng dòng</button>
          </p>
        ) : null}
        {suggestions.length > 0 ? (
          <div className="quick-field">
            <span className="quick-label">Hay ghi</span>
            <div className="choice-chips">
              {suggestions.map((suggestion) => (
                <button className="choice-chip suggestion-chip" key={suggestion.title} onClick={() => applySuggestion(suggestion)} title={suggestion.title} type="button">
                  {suggestion.title} · {moneyFormatter.format(suggestion.amount)} ₫
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="form-grid">
          <label>Số tiền <strong>*</strong>
            <input autoFocus className="amount-input" inputMode="numeric" onChange={(event) => setAmountText(formatMoneyInput(event.target.value))} placeholder="0" value={amountText} />
            <small className="text-muted-foreground">Gõ 35000, 35k hoặc 1tr2.</small>
          </label>
          <label>Nội dung <strong>*</strong>
            <input maxLength={200} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ: Cà phê, Đổ xăng" value={title} />
          </label>
        </div>

        <div className="quick-field">
          <span className="quick-label">Nhóm chi <strong>*</strong></span>
          <div className="choice-chips">
            {EXPENSE_CATEGORIES.map((value) => (
              <button aria-pressed={category === value} className="choice-chip" key={value} onClick={() => setCategory(value)} type="button">{value}</button>
            ))}
          </div>
        </div>

        <div className="quick-field">
          <span className="quick-label">Ngày chi</span>
          <div className="choice-chips">
            <button aria-pressed={date === today} className="choice-chip" onClick={() => chooseDate(today)} type="button">Hôm nay</button>
            <button aria-pressed={date === yesterday} className="choice-chip" onClick={() => chooseDate(yesterday)} type="button">Hôm qua</button>
            <input aria-label="Chọn ngày khác" className="quick-date" max={today} onChange={(event) => chooseDate(event.target.value)} type="date" value={date} />
            {time ? <small className="text-muted-foreground">lúc {time} theo hóa đơn</small> : null}
          </div>
        </div>

        <div className="form-grid">
          <label>Nơi mua<input maxLength={200} onChange={(event) => setMerchantName(event.target.value)} placeholder="Không bắt buộc" value={merchantName} /></label>
          {members.length > 1 ? (
            <label>Người chi<select onChange={(event) => setPaidByUserId(event.target.value)} value={paidByUserId}>
              {members.map((member) => <option key={member.userId} value={member.userId}>{member.displayName}</option>)}
            </select></label>
          ) : null}
        </div>

        <div className="quick-field">
          <span className="quick-label">Thanh toán</span>
          <div className="choice-chips">
            {QUICK_PAYMENT_METHODS.map((value) => (
              <button aria-pressed={paymentMethod === value} className="choice-chip" key={value} onClick={() => setPaymentMethod(paymentMethod === value ? "" : value)} type="button">{value}</button>
            ))}
          </div>
        </div>
      </section>

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="form-actions quick-actions">
        <button className="text-button" onClick={() => onOpenDetails(currentValues())} type="button">Nhập chi tiết: nhiều mặt hàng, liên kết tài sản</button>
        <button className="secondary-button" onClick={() => router.back()} type="button">Hủy</button>
        <button className="primary-button" disabled={isSubmitting} type="submit">{isSubmitting ? "Đang lưu..." : "Lưu khoản chi"}</button>
      </div>
    </form>
  );
}
