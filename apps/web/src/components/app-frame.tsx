"use client";

import {
  ChevronsUpDown,
  Layers,
  LayoutDashboard,
  Package,
  Plus,
  Receipt,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { SignOutButton } from "@/components/sign-out-button";

type NavItem = { label: string; href: string; icon: LucideIcon };

const trashItem: NavItem = { label: "Thùng rác", href: "/trash", icon: Trash2 };

const navItems: NavItem[] = [
  { label: "Tổng quan", href: "/", icon: LayoutDashboard },
  { label: "Tài sản", href: "/assets", icon: Package },
  { label: "Lịch sử dùng tiền", href: "/expenses", icon: Receipt },
  { label: "Không gian", href: "/spaces", icon: Layers },
  { label: "Chia sẻ", href: "#", icon: Share2 },
  trashItem,
];

const administratorItem: NavItem = { label: "Danh mục chung", href: "/admin/catalog", icon: ShieldCheck };
const aiAdministratorItem: NavItem = { label: "Cấu hình AI", href: "/admin/ai", icon: Sparkles };

type AppFrameProps = {
  children: ReactNode;
  context: {
    spaceName: string;
    userName: string;
    role: "owner" | "manager" | "viewer";
    isAdministrator: boolean;
  } | null;
};

const roleLabels = {
  owner: "Chủ không gian",
  manager: "Quản lý",
  viewer: "Người xem",
} as const;

export function AppFrame({ children, context }: AppFrameProps) {
  const pathname = usePathname();

  if (!context) {
    return children;
  }

  const initials = context.userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((part) => part.slice(0, 1).toLocaleUpperCase("vi-VN"))
    .join("");

  function isActive(href: string) {
    if (href === "#") return false;
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function renderItem({ label, href, icon: Icon }: NavItem, className = "") {
    const active = isActive(href);
    return (
      <Link
        aria-current={active ? "page" : undefined}
        className={`${className} ${active ? "active" : ""}`.trim()}
        href={href}
        key={label}
      >
        <Icon aria-hidden="true" />
        {label}
      </Link>
    );
  }

  function renderIconLink({ label, href, icon: Icon }: NavItem) {
    const active = isActive(href);
    return (
      <Link aria-current={active ? "page" : undefined} aria-label={label} className={active ? "active" : undefined} href={href} title={label}>
        <Icon aria-hidden="true" />
      </Link>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span>Tài sản</span>
        </Link>

        <Link className="space-switcher" href="/spaces">
          <span className="space-avatar" aria-hidden="true">{context.spaceName.slice(0, 1).toLocaleUpperCase("vi-VN")}</span>
          <span>
            <small>Không gian hiện hành</small>
            <strong>{context.spaceName}</strong>
          </span>
          <ChevronsUpDown aria-hidden="true" className="size-4 opacity-70" />
        </Link>

        <nav aria-label="Điều hướng chính">
          {navItems.map((item) => renderItem(item, "nav-item"))}
          {context.isAdministrator ? renderItem(administratorItem, "nav-item") : null}
          {context.isAdministrator ? renderItem(aiAdministratorItem, "nav-item") : null}
        </nav>

        <div className="sidebar-footer">
          <div className="user-avatar" aria-hidden="true">{initials}</div>
          <div className="min-w-0 flex-1">
            <strong className="truncate">{context.userName}</strong>
            <span>{roleLabels[context.role]}</span>
          </div>
          <SignOutButton />
        </div>
      </aside>

      <section className="subpage-workspace">
        <header className="mobile-top-bar">
          <Link className="mobile-brand" href="/">
            <span className="brand-mark" aria-hidden="true">T</span>
            <span>Tài sản</span>
          </Link>
          <nav aria-label="Tiện ích">
            {context.isAdministrator ? renderIconLink(administratorItem) : null}
            {context.isAdministrator ? renderIconLink(aiAdministratorItem) : null}
            {renderIconLink(trashItem)}
          </nav>
          <SignOutButton />
        </header>
        {children}
        <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại">
          {renderItem({ label: "Tổng quan", href: "/", icon: LayoutDashboard })}
          {renderItem({ label: "Tài sản", href: "/assets", icon: Package })}
          <Link aria-label="Thêm tài sản" className="mobile-add-link" href="/assets/new">
            <Plus aria-hidden="true" />
          </Link>
          {renderItem({ label: "Chi tiêu", href: "/expenses", icon: Receipt })}
          {renderItem({ label: "Không gian", href: "/spaces", icon: Layers })}
        </nav>
      </section>
    </div>
  );
}
