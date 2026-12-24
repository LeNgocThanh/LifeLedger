"use client";

import { DEADLINE_NAMES, DEADLINE_TERMS, extendDeadline } from "@qlts/domain";
import { CalendarClock, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { daysBetween, UPCOMING_WINDOW_DAYS } from "@/lib/reminder-policy";

type Deadline = { id: string; name: string; dueDate: string };

function describeDaysLeft(daysLeft: number) {
  if (daysLeft === 0) return "hết hạn hôm nay";
  return daysLeft > 0 ? `còn ${daysLeft} ngày` : `đã hết hạn ${-daysLeft} ngày`;
}

function DeadlineForm({ deadline, today, isPending, onCancel, onSubmit }: {
  deadline?: Deadline;
  today: string;
  isPending: boolean;
  onCancel: () => void;
  onSubmit: (values: { name: string; dueDate: string }) => void;
}) {
  const [name, setName] = useState(deadline?.name ?? "");
  const [dueDate, setDueDate] = useState(deadline?.dueDate ?? "");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({ name, dueDate });
  }

  return (
    <form className="bg-muted/40 space-y-3 rounded-lg border p-3" onSubmit={handleSubmit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium">
          Tên giấy tờ
          <Input className="bg-background" list="deadline-names" maxLength={100} onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Đăng kiểm" required value={name} />
          <datalist id="deadline-names">
            {DEADLINE_NAMES.map((option) => <option key={option} value={option} />)}
          </datalist>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Ngày hết hạn
          <Input className="bg-background" onChange={(event) => setDueDate(event.target.value)} required type="date" value={dueDate} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {DEADLINE_TERMS.map((term) => (
          <Button key={term.months} onPress={() => setDueDate(extendDeadline(deadline?.dueDate ?? null, today, term.months))} size="sm" variant="outline">
            {term.label}
          </Button>
        ))}
        <span className="text-muted-foreground text-xs">
          Tính từ {deadline && deadline.dueDate > today ? "hạn cũ" : "hôm nay"}
        </span>
      </div>
      <div className="flex gap-2">
        <Button isDisabled={isPending} size="sm" type="submit">{isPending ? "Đang lưu..." : "Lưu"}</Button>
        <Button isDisabled={isPending} onPress={onCancel} size="sm" variant="ghost">Hủy</Button>
      </div>
    </form>
  );
}

/** Hạn giấy tờ của một tài sản. `today` là ngày hiện tại theo múi giờ không gian. */
export function AssetDeadlines({ assetId, canManage, deadlines, today }: { assetId: string; canManage: boolean; deadlines: Deadline[]; today: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);

  function open(target: string | "new" | null) {
    setError("");
    setEditing(target);
  }

  async function send(method: "POST" | "PATCH" | "DELETE", deadlineId?: string, values?: { name: string; dueDate: string }) {
    setError("");
    setIsPending(true);
    try {
      const response = await fetch(`/api/v1/assets/${assetId}/deadlines${deadlineId ? `/${deadlineId}` : ""}`, {
        method,
        ...(values ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) } : {}),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setError(result?.message ?? "Không thể lưu hạn giấy tờ.");
        return;
      }
      setEditing(null);
      router.refresh();
    } catch {
      setError("Không thể kết nối tới hệ thống.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-4">
      {deadlines.length > 0 ? (
        <ul className="divide-y">
          {deadlines.map((deadline) => {
            const daysLeft = daysBetween(today, deadline.dueDate);
            if (editing === deadline.id) {
              return (
                <li className="py-3 first:pt-0 last:pb-0" key={deadline.id}>
                  <DeadlineForm deadline={deadline} isPending={isPending} onCancel={() => open(null)} onSubmit={(values) => void send("PATCH", deadline.id, values)} today={today} />
                </li>
              );
            }
            return (
              <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0" key={deadline.id}>
                <div className="min-w-0 flex-1">
                  <strong className="block text-sm font-medium break-words">{deadline.name}</strong>
                  <span className="text-muted-foreground text-sm">
                    {new Date(`${deadline.dueDate}T00:00:00`).toLocaleDateString("vi-VN")}{" "}
                    <span className={daysLeft <= UPCOMING_WINDOW_DAYS ? "font-medium text-amber-700" : undefined}>· {describeDaysLeft(daysLeft)}</span>
                  </span>
                </div>
                {canManage ? (
                  <div className="flex gap-1">
                    <Button aria-label={`Gia hạn hoặc sửa ${deadline.name}`} isDisabled={isPending} onPress={() => open(deadline.id)} size="sm" variant="outline">Gia hạn</Button>
                    <Button
                      aria-label={`Xóa ${deadline.name}`}
                      isDisabled={isPending}
                      onPress={() => { if (window.confirm(`Xóa hạn "${deadline.name}"?`)) void send("DELETE", deadline.id); }}
                      size="sm"
                      variant="ghost"
                    >
                      Xóa
                    </Button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : editing !== "new" ? (
        <p className="text-muted-foreground flex items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center text-sm">
          <CalendarClock aria-hidden="true" className="size-4 shrink-0" />
          Chưa có hạn nào. Thêm đăng kiểm, bảo hiểm hoặc hợp đồng để được nhắc trước.
        </p>
      ) : null}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {canManage && editing === "new" ? <DeadlineForm isPending={isPending} onCancel={() => open(null)} onSubmit={(values) => void send("POST", undefined, values)} today={today} /> : null}
      {canManage && editing !== "new" ? (
        <Button isDisabled={isPending} onPress={() => open("new")} size="sm" variant="outline">
          <Plus />
          Thêm hạn giấy tờ
        </Button>
      ) : null}
    </div>
  );
}
