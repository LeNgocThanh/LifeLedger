"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Space = {
  id: string;
  name: string;
  type: "personal" | "family";
  role: "owner" | "manager" | "viewer";
};

type Member = {
  userId: string;
  displayName: string;
  email: string;
  role: "owner" | "manager" | "viewer";
};

async function send<T>(path: string, options: RequestInit) {
  const response = await fetch(path, { ...options, headers: { "Content-Type": "application/json", ...options.headers } });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message ?? "Không thể thực hiện thao tác.");
  return result.data as T;
}

const roleLabels = { owner: "Chủ không gian", manager: "Quản lý", viewer: "Người xem" } as const;

export function SpaceManagement({
  currentSpaceId,
  currentSpaceType,
  currentRole,
  initialSpaces,
  initialMembers,
}: {
  currentSpaceId: string;
  currentSpaceType: "personal" | "family";
  currentRole: Space["role"];
  initialSpaces: Space[];
  initialMembers: Member[];
}) {
  const router = useRouter();
  const [spaces, setSpaces] = useState(initialSpaces);
  const [members, setMembers] = useState(initialMembers);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"manager" | "viewer">("viewer");
  const [inviteLink, setInviteLink] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function selectSpace(spaceId: string) {
    setBusy(true);
    setError("");
    try {
      await send("/api/v1/spaces/active", { method: "POST", body: JSON.stringify({ spaceId }) });
      router.push("/");
      router.refresh();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Không thể chọn không gian.");
      setBusy(false);
    }
  }

  async function createSpace(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const created = await send<{ id: string }>("/api/v1/spaces", {
        method: "POST",
        body: JSON.stringify({ name, defaultCurrency: "VND", timezone: "Asia/Bangkok" }),
      });
      setSpaces((value) => [...value, { id: created.id, name, type: "family", role: "owner" }]);
      setName("");
      await selectSpace(created.id);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Không thể tạo không gian.");
      setBusy(false);
    }
  }

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await send<{ token: string }>(`/api/v1/spaces/${currentSpaceId}/invitations`, {
        method: "POST",
        body: JSON.stringify({ email, role: inviteRole }),
      });
      setInviteLink(`${window.location.origin}/invitations/${result.token}`);
      setMessage("Đã tạo lời mời. Hãy gửi liên kết cho đúng người nhận.");
      setEmail("");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Không thể tạo lời mời.");
    } finally {
      setBusy(false);
    }
  }

  async function updateRole(userId: string, role: Member["role"]) {
    setError("");
    try {
      await send(`/api/v1/spaces/${currentSpaceId}/members/${userId}`, { method: "PATCH", body: JSON.stringify({ role }) });
      setMembers((value) => value.map((member) => member.userId === userId ? { ...member, role } : member));
    } catch (value) {
      setError(value instanceof Error ? value.message : "Không thể đổi vai trò.");
    }
  }

  async function removeMember(userId: string) {
    if (!window.confirm("Xóa thành viên này khỏi không gian?")) return;
    setError("");
    try {
      await send(`/api/v1/spaces/${currentSpaceId}/members/${userId}`, { method: "DELETE" });
      setMembers((value) => value.filter((member) => member.userId !== userId));
    } catch (value) {
      setError(value instanceof Error ? value.message : "Không thể xóa thành viên.");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div><h2 className="text-lg font-semibold">Không gian của bạn</h2><p className="text-muted-foreground text-sm">Chọn dữ liệu đang làm việc.</p></div>
        <div className="space-y-2">
          {spaces.map((space) => <button className={`flex w-full items-center justify-between rounded-lg border p-3 text-left ${space.id === currentSpaceId ? "border-primary bg-primary/5" : ""}`} disabled={busy} key={space.id} onClick={() => void selectSpace(space.id)} type="button"><span><strong className="block text-sm">{space.name}</strong><small className="text-muted-foreground">{space.type === "personal" ? "Cá nhân" : "Gia đình"}</small></span><span className="text-muted-foreground text-xs">{roleLabels[space.role]}</span></button>)}
        </div>
        <form className="space-y-3 border-t pt-4" onSubmit={createSpace}>
          <label className="block text-sm font-medium" htmlFor="space-name">Tạo không gian gia đình</label>
          <input className="min-h-10 w-full rounded-md border bg-background px-3 text-sm" id="space-name" maxLength={160} onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Gia đình Nguyễn" required value={name} />
          <button className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" disabled={busy} type="submit">Tạo không gian</button>
        </form>
      </section>

      <section className="space-y-5 rounded-xl border bg-card p-5">
        <div><h2 className="text-lg font-semibold">Thành viên</h2><p className="text-muted-foreground text-sm">Vai trò áp dụng cho mọi tài sản xuất hiện trong không gian.</p></div>
        {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        {message ? <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p> : null}
        <div className="divide-y rounded-lg border">
          {members.map((member) => <div className="flex flex-wrap items-center gap-3 p-3" key={member.userId}><div className="min-w-0 flex-1"><strong className="block truncate text-sm">{member.displayName}</strong><span className="text-muted-foreground block truncate text-xs">{member.email}</span></div>{currentRole === "owner" ? <><select className="rounded-md border bg-background px-2 py-1.5 text-sm" onChange={(event) => void updateRole(member.userId, event.target.value as Member["role"])} value={member.role}><option value="owner">Chủ</option><option value="manager">Quản lý</option><option value="viewer">Người xem</option></select><button className="text-sm text-red-600" onClick={() => void removeMember(member.userId)} type="button">Xóa</button></> : <span className="text-muted-foreground text-sm">{roleLabels[member.role]}</span>}</div>)}
        </div>
        {currentSpaceType === "family" && currentRole !== "viewer" ? <form className="space-y-3 border-t pt-4" onSubmit={invite}>
          <h3 className="font-medium">Mời thành viên</h3>
          <div className="grid gap-3 sm:grid-cols-[1fr_150px_auto]"><input className="min-h-10 rounded-md border bg-background px-3 text-sm" onChange={(event) => setEmail(event.target.value)} placeholder="email@example.com" required type="email" value={email} /><select className="rounded-md border bg-background px-3 text-sm" onChange={(event) => setInviteRole(event.target.value as typeof inviteRole)} value={inviteRole}><option value="viewer">Người xem</option><option value="manager">Quản lý</option></select><button className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" disabled={busy} type="submit">Tạo lời mời</button></div>
          {inviteLink ? <div className="flex gap-2"><input className="min-h-10 min-w-0 flex-1 rounded-md border bg-muted px-3 text-sm" readOnly value={inviteLink} /><button className="rounded-md border px-3 text-sm" onClick={() => void navigator.clipboard.writeText(inviteLink)} type="button">Sao chép</button></div> : null}
        </form> : currentSpaceType === "personal" ? <p className="text-muted-foreground border-t pt-4 text-sm">Tạo hoặc chọn một không gian gia đình để mời thành viên.</p> : null}
      </section>
    </div>
  );
}
