"use client";

import React, { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CheckSquare,
  Target,
  CalendarClock,
  MessageSquareText,
  BarChart3,
  Bell,
  UserCircle2,
  LogOut,
  Plus,
  Menu,
  X,
  CheckCheck,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Clock,
  ChevronRight,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { SafeUser } from "@/lib/auth";
import type { AiStatusInfo } from "@/lib/ai";
import { cn, getInitials } from "@/lib/utils";
import { BrandLogo } from "./brand-logo";
import { AiModeBadge } from "./ai-mode-badge";
import { TaskModal } from "./task-modal";
import { useToast } from "./toast-provider";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface AppShellProps {
  user: SafeUser;
  aiStatus: AiStatusInfo;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "Smart Tasks", icon: CheckSquare },
  { href: "/goal-generator", label: "AI Goal Generator", icon: Target, badge: "AI" },
  { href: "/daily-planner", label: "AI Daily Planner", icon: CalendarClock, badge: "AI" },
  { href: "/assistant", label: "AI Assistant", icon: MessageSquareText, badge: "AI" },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": {
    title: "Dashboard",
    subtitle: "Command center & live productivity pulse",
  },
  "/tasks": {
    title: "Smart Task Management",
    subtitle: "Organize, filter, prioritize, and complete tasks",
  },
  "/goal-generator": {
    title: "AI Goal-to-Task Generator",
    subtitle: "Turn any goal into a prioritized, scheduled roadmap",
  },
  "/daily-planner": {
    title: "AI Daily Planner",
    subtitle: "Intelligent time-blocked daily schedule from live tasks",
  },
  "/assistant": {
    title: "TaskPilot AI Assistant",
    subtitle: "Chat with your personal AI productivity agent",
  },
  "/analytics": {
    title: "Productivity Analytics",
    subtitle: "Daily, weekly, and monthly completion insights",
  },
  "/notifications": {
    title: "Notifications & Reminders",
    subtitle: "Upcoming deadlines, overdue alerts & daily briefings",
  },
  "/profile": {
    title: "Profile & Preferences",
    subtitle: "Manage account settings, daily goals & AI status",
  },
};

export function AppShell({ user: initialUser, aiStatus, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();

  const [user, setUser] = useState<SafeUser>(initialUser);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const meta = PAGE_META[pathname] || {
    title: "TaskPilot AI",
    subtitle: "Your Personal AI Agent – Plan Smart, Work Better.",
  };

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?sync=true", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setNotifications((data.notifications || []).slice(0, 6));
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // silent background refresh
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/notifications?sync=true", { cache: "no-store" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setNotifications((data.notifications || []).slice(0, 6));
        setUnreadCount(data.unreadCount || 0);
      })
      .catch(() => {});
    const handler = () => {
      void fetchNotifications();
    };
    const userHandler = (e: Event) => {
      const detail = (e as CustomEvent<SafeUser>).detail;
      if (detail) setUser(detail);
    };
    window.addEventListener("taskpilot:tasks-changed", handler);
    window.addEventListener("taskpilot:notifications-changed", handler);
    window.addEventListener("taskpilot:user-updated", userHandler);
    return () => {
      active = false;
      window.removeEventListener("taskpilot:tasks-changed", handler);
      window.removeEventListener("taskpilot:notifications-changed", handler);
      window.removeEventListener("taskpilot:user-updated", userHandler);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  async function handleMarkAllRead() {
    try {
      const res = await fetch("/api/notifications", { method: "PATCH" });
      if (!res.ok) return;
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      window.dispatchEvent(new CustomEvent("taskpilot:notifications-changed"));
      toast({ title: "All notifications marked read", variant: "success" });
    } catch {
      toast({ title: "Failed to mark read", variant: "error" });
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast({
        title: "Signed out",
        description: "See you soon on TaskPilot AI.",
        variant: "info",
      });
      router.push("/login");
      router.refresh();
    } catch {
      setLoggingOut(false);
      toast({ title: "Sign out failed", variant: "error" });
    }
  }

  function renderNotifIcon(type: string) {
    if (type === "overdue")
      return <AlertTriangle className="h-4 w-4 text-rose-400" />;
    if (type === "completed")
      return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
    if (type === "ai_plan")
      return <Sparkles className="h-4 w-4 text-violet-400" />;
    return <Clock className="h-4 w-4 text-sky-400" />;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <Link href="/" className="transition hover:opacity-90">
            <BrandLogo size="md" showTagline />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setQuickAddOpen(true);
          }}
          className="btn-electric flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" />
          Quick Add Task
        </button>

        <nav className="space-y-1" aria-label="Workspace Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "border border-blue-400/25 bg-gradient-to-r from-blue-500/20 via-indigo-500/16 to-violet-500/15 text-white shadow-sm shadow-blue-950/50"
                    : "border border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                )}
              >
                {active && (
                  <span className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-gradient-to-b from-sky-400 to-violet-500" />
                )}
                <span className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      "h-4.5 w-4.5 transition",
                      active
                        ? "text-sky-300"
                        : "text-slate-400 group-hover:text-slate-200"
                    )}
                  />
                  <span>{item.label}</span>
                </span>
                {item.href === "/notifications" && unreadCount > 0 ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500/90 px-1.5 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                ) : item.badge ? (
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wider",
                      active
                        ? "bg-violet-400/25 text-violet-100"
                        : "bg-white/[0.06] text-violet-300/90 group-hover:bg-violet-500/20"
                    )}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-4">
        {/* Compact AI Agent Orb Shortcut Card */}
        <Link
          href="/assistant"
          className="group block overflow-hidden rounded-2xl border border-violet-400/20 bg-gradient-to-br from-blue-600/15 via-indigo-900/25 to-violet-700/20 p-3 transition hover:border-violet-400/40"
        >
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#050814]">
              <Image
                src="/images/ai-assistant-orb.png"
                alt="TaskPilot AI Assistant Orb"
                fill
                className="object-cover transition duration-500 group-hover:scale-110"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                Ask TaskPilot Agent
              </p>
              <p className="truncate text-[11px] text-slate-300/80">
                Plan, triage & break goals
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-white" />
          </div>
        </Link>

        {/* User Profile Row */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-2.5">
          <Link
            href="/profile"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-0.5 transition hover:opacity-90"
          >
            {user.avatarUrl ? (
              <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-white/15">
                <Image
                  src={user.avatarUrl}
                  alt={user.name}
                  fill
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-xs font-bold text-white">
                {getInitials(user.name)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {user.roleTitle}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-transparent text-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[264px] shrink-0 border-r border-white/[0.08] bg-[#060a18]/85 backdrop-blur-2xl lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative h-full w-[280px] max-w-[85vw] border-r border-white/10 bg-[#060b1c] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[264px]">
        {/* Sticky Glass Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#050917]/78 px-4 backdrop-blur-2xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold tracking-tight text-white sm:text-lg">
                {meta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-400 sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <AiModeBadge
              mode={aiStatus.mode}
              model={aiStatus.model}
              compact
              className="hidden md:inline-flex"
            />

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="btn-glass inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">New Task</span>
            </button>

            {/* Notifications Bell Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                  if (!notifOpen) fetchNotifications();
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/10 hover:text-white"
                aria-label="Open notifications"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-gradient-to-r from-rose-500 to-pink-500 px-1 text-[10px] font-bold text-white shadow">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="glass-panel animate-fade-up absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-white/15 sm:w-96">
                  <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        Reminders & Alerts
                      </span>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:text-sky-200"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 divide-y divide-white/[0.06] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-slate-400">
                        You&apos;re all caught up! No active alerts.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          href="/notifications"
                          onClick={() => setNotifOpen(false)}
                          className={cn(
                            "flex items-start gap-3 px-4 py-3 transition hover:bg-white/[0.05]",
                            !n.isRead && "bg-blue-500/[0.06]"
                          )}
                        >
                          <div className="mt-0.5 rounded-lg border border-white/10 bg-white/5 p-1.5">
                            {renderNotifIcon(n.type)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-xs font-semibold text-white">
                                {n.title}
                              </p>
                              {!n.isRead && (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                              )}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                              {n.message}
                            </p>
                            <p className="mt-1 text-[10px] text-slate-500">
                              {formatDistanceToNow(new Date(n.createdAt), {
                                addSuffix: true,
                              })}
                            </p>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>

                  <Link
                    href="/notifications"
                    onClick={() => setNotifOpen(false)}
                    className="block border-t border-white/[0.08] bg-white/[0.02] py-2.5 text-center text-xs font-semibold text-sky-300 transition hover:bg-white/[0.06]"
                  >
                    View all notifications
                  </Link>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-1 pr-2.5 transition hover:bg-white/10"
                aria-label="Account menu"
              >
                {user.avatarUrl ? (
                  <div className="relative h-7 w-7 overflow-hidden rounded-lg">
                    <Image
                      src={user.avatarUrl}
                      alt={user.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 text-[11px] font-bold text-white">
                    {getInitials(user.name)}
                  </div>
                )}
                <span className="hidden max-w-[110px] truncate text-xs font-semibold text-slate-200 sm:inline">
                  {user.name.split(" ")[0]}
                </span>
              </button>

              {profileOpen && (
                <div className="glass-panel animate-fade-up absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-white/15 p-1.5">
                  <div className="border-b border-white/[0.08] px-3 py-2.5">
                    <p className="truncate text-xs font-semibold text-white">
                      {user.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {user.email}
                    </p>
                  </div>
                  <Link
                    href="/profile"
                    onClick={() => setProfileOpen(false)}
                    className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                  >
                    <UserCircle2 className="h-4 w-4 text-sky-400" />
                    Profile & Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/15"
                  >
                    <LogOut className="h-4 w-4" />
                    {loggingOut ? "Signing out..." : "Sign Out"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* Global Quick Add Task Modal */}
      <TaskModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  );
}
