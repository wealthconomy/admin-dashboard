"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useGetMeQuery } from "@/lib/redux/features/authApi";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Library,
  ShieldCheck,
  UserPlus,
  Settings,
  LifeBuoy,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Activity,
  ArrowRightLeft,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Info,
  ShieldAlert,
  BarChart,
  Terminal,
  Lock,
  ArrowLeft,
  Send,
  Sliders,
  Loader2,
  Mail,
  HelpCircle,
  Flag,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  NotificationProvider,
  useNotifications,
} from "@/context/NotificationContext";
import { SocketProvider } from "@/context/SocketContext";
import {
  UnreadCountProvider,
  useUnreadCounts,
} from "@/context/UnreadCountContext";
import {
  InterestDisbursementProvider,
  useInterestDisbursement,
} from "@/context/InterestDisbursementContext";
import { toast } from "sonner";
import { AdminChatWidget } from "@/components/AdminChatWidget";
import {
  selectIsAccessDenied,
  setAccessDenied,
} from "@/lib/redux/features/authSlice";
import { useGetWealthGroupReportsQuery } from "@/lib/redux/features/supportApi";
import { useGetAdminWithdrawalsQuery } from "@/lib/redux/features/paymentsApi";
import { useGetKycProfilesQuery } from "@/lib/redux/features/usersApi";
import { unwrapKycList } from "@/components/dashboard/kyc/kycUtils";

interface SubItem {
  name: string;
  href: string;
  icon: any;
}

interface SidebarItem {
  name: string;
  icon: any;
  href: string;
  hasDropdown?: boolean;
  subItems?: SubItem[];
}

const sidebarItems: SidebarItem[] = [
  { name: "Overview", icon: LayoutDashboard, href: "/dashboard" },
  {
    name: "User Operations",
    icon: Users,
    href: "#",
    hasDropdown: true,
    subItems: [
      {
        name: "User Management",
        href: "/dashboard/users",
        icon: Users,
      },
      {
        name: "KYC Verification",
        href: "/dashboard/users/kyc",
        icon: ShieldCheck,
      },
      {
        name: "Activities Management",
        href: "/dashboard/users/activities",
        icon: Activity,
      },
      {
        name: "Transaction Management",
        href: "/dashboard/users/transactions",
        icon: ArrowRightLeft,
      },
      {
        name: "Deposits",
        href: "/dashboard/users/deposits",
        icon: ArrowDownToLine,
      },
      {
        name: "Withdrawals",
        href: "/dashboard/users/withdrawals",
        icon: ArrowUpFromLine,
      },
    ],
  },
  { name: "Blog Management", icon: BookOpen, href: "/dashboard/blog" },
  { name: "Library Management", icon: Library, href: "/dashboard/library" },
  {
    name: "Financial Assessments",
    icon: HelpCircle,
    href: "/dashboard/assessments",
  },
  { name: "Support Centre", icon: LifeBuoy, href: "/dashboard/support" },
  { name: "Group Reports", icon: Flag, href: "/dashboard/group-reports" },
  { name: "Users Referrals", icon: UserPlus, href: "/dashboard/referrals" },
  {
    name: "Push Notifications",
    icon: Send,
    href: "/dashboard/push-notifications",
  },
  { name: "Reports & Analytics", icon: BarChart, href: "/dashboard/reports" },
  { name: "Newsletter Subscribers", icon: Mail, href: "/dashboard/newsletter" },
  { name: "Admin Management", icon: ShieldCheck, href: "/dashboard/admin" },
  { name: "System Audit Logs", icon: Terminal, href: "/dashboard/audit-logs" },
  {
    name: "System Configuration",
    icon: Sliders,
    href: "/dashboard/system-config",
  },
  { name: "Account Settings", icon: Settings, href: "/dashboard/settings" },
];

import {
  checkRoutePermission,
  getFirstAllowedRoute,
  hasPermission,
  syncUserPermissionsCache,
} from "@/lib/permissions";

function DashboardHeader({
  setIsSidebarOpen,
  setShowLogoutModal,
}: {
  setIsSidebarOpen: (val: boolean) => void;
  setShowLogoutModal: (val: boolean) => void;
  adminTeamRole?: string;
}) {
  const router = useRouter();
  const { unreadCount, notifications } = useNotifications();
  const { isDisbursing } = useInterestDisbursement();
  const { data: meData } = useGetMeQuery(undefined);
  const loggedInUser = useSelector((state: any) => state.auth.user);
  const user = meData?.data || loggedInUser;

  // Compute adminName safely — only read localStorage on the client to avoid hydration mismatch
  const [adminName, setAdminName] = useState("Admin");
  useEffect(() => {
    if (user?.firstName) {
      setAdminName(`${user.firstName} ${user.lastName || ""}`.trim());
    } else {
      const stored = localStorage.getItem("adminName");
      if (stored) setAdminName(stored);
    }
  }, [user]);

  const adminAvatar =
    user?.imageUrl ||
    user?.image ||
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop";

  return (
    <header className="h-[73px] bg-white border-b border-border/50 flex items-center justify-between px-4 sm:px-8 shrink-0">
      <div className="flex items-center gap-4 lg:hidden">
        <button onClick={() => setIsSidebarOpen(true)}>
          <Menu className="h-6 w-6 text-slate" />
        </button>
        <span className="font-bold font-outfit text-primary hidden sm:inline">
          Wealthconomy
        </span>
      </div>

      <div className="hidden lg:block">
        <h2
          className="text-lg font-bold font-outfit text-dark whitespace-nowrap"
          suppressHydrationWarning
        >
          Hi {adminName}
        </h2>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        {isDisbursing && (
          <Link
            href="/dashboard/system-config?tab=disbursement-engine"
            title="Interest disbursement is running in the background. You can continue working normally."
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#155D5F]/10 border border-[#155D5F]/20 text-[#155D5F] text-xs font-bold hover:bg-[#155D5F]/15 transition-colors animate-in fade-in duration-300"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">
              Disbursing interest...
            </span>
          </Link>
        )}
        <Popover>
          <PopoverTrigger asChild>
            <button className="relative flex items-center justify-center h-10 w-10 rounded-full bg-surface hover:bg-surface/80 transition-all border border-border/30 active:scale-90 group cursor-pointer">
              <Bell className="h-4.5 w-4.5 text-primary group-hover:rotate-12 transition-transform" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-4 w-4 bg-red-500 rounded-full border-2 border-white flex items-center justify-center text-[8px] font-bold text-white animate-in zoom-in-50 duration-300">
                  {unreadCount}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-[380px] p-0 bg-white border-border/40 shadow-2xl rounded-[24px] overflow-hidden animate-in zoom-in-95 duration-200"
          >
            <div className="p-5 pb-3 border-b border-border/20 flex items-center justify-between bg-surface/30">
              <h3 className="text-sm font-bold font-outfit text-dark tracking-tight">
                Recent Notifications
              </h3>
              {unreadCount > 0 && (
                <Badge
                  variant="outline"
                  className="bg-primary/5 text-primary border-none text-[10px] font-bold px-2 py-0.5 rounded-full"
                >
                  {unreadCount} New
                </Badge>
              )}
            </div>
            <div className="max-h-[350px] overflow-y-auto overflow-x-hidden">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className={`p-4 flex gap-3 hover:bg-surface/50 border-b border-border/10 cursor-pointer transition-colors group ${n.status === "unread" ? "bg-primary/[0.02]" : ""}`}
                  onClick={() => router.push("/dashboard/notifications")}
                >
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                      n.color === "emerald"
                        ? "text-emerald-600 bg-emerald-50"
                        : n.color === "blue"
                          ? "text-blue-600 bg-blue-50"
                          : n.color === "purple"
                            ? "text-purple-600 bg-purple-50"
                            : n.color === "orange"
                              ? "text-orange-600 bg-orange-50"
                              : "text-slate-600 bg-slate-50"
                    }`}
                  >
                    <n.icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {n.status === "unread" && (
                          <span
                            className="h-2 w-2 rounded-full bg-red-500 shrink-0"
                            title="Unread"
                          />
                        )}
                        <p className="text-[12px] font-bold text-dark group-hover:text-primary transition-colors truncate">
                          {n.title}
                        </p>
                      </div>
                      <span className="text-[10px] font-medium text-slate-400 shrink-0">
                        {n.time}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-700 leading-relaxed line-clamp-2">
                      {n.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 bg-surface/50 text-center border-t border-border/20">
              <Link
                href="/dashboard/notifications"
                className="text-xs font-bold text-primary hover:underline transition-all"
              >
                See all notifications
              </Link>
            </div>
          </PopoverContent>
        </Popover>

        <Link
          href="/dashboard/settings"
          className="hover:opacity-80 transition-opacity"
        >
          <Avatar className="h-8 w-8 border border-border/50">
            <AvatarImage src={adminAvatar} alt={adminName} />
            <AvatarFallback className="bg-primary/5 text-primary text-xs font-bold">
              {adminName.charAt(0)}
            </AvatarFallback>
          </Avatar>
        </Link>
        <button
          onClick={() => setShowLogoutModal(true)}
          className="hover:opacity-80 transition-opacity cursor-pointer shrink-0"
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M15.3235 2.66797C18.6336 2.66797 21.3332 5.3213 21.3332 8.58797V14.9746H13.1936C12.6103 14.9746 12.1491 15.428 12.1491 16.0013C12.1491 16.5613 12.6103 17.028 13.1936 17.028H21.3332V23.4013C21.3332 26.668 18.6336 29.3346 15.2963 29.3346H8.68976C5.36612 29.3346 2.6665 26.6813 2.6665 23.4146V8.6013C2.6665 5.3213 5.37968 2.66797 8.70333 2.66797H15.3235ZM24.7201 11.4016C25.1201 10.9882 25.7734 10.9882 26.1734 11.3882L30.0668 15.2682C30.2668 15.4682 30.3734 15.7216 30.3734 16.0016C30.3734 16.2682 30.2668 16.5349 30.0668 16.7216L26.1734 20.6016C25.9734 20.8016 25.7068 20.9082 25.4534 20.9082C25.1868 20.9082 24.9201 20.8016 24.7201 20.6016C24.3201 20.2016 24.3201 19.5482 24.7201 19.1482L26.8534 17.0282L21.3332 17.028V14.9746L26.8534 14.9749L24.7201 12.8549C24.3201 12.4549 24.3201 11.8016 24.7201 11.4016Z"
              fill="#DE2020"
            />
          </svg>
        </button>
      </div>
    </header>
  );
}

function DashboardLayoutContent({ children }: { children: React.ReactNode }) {
  const { totalSupportUnread } = useUnreadCounts();
  const { data: pendingReportsData } = useGetWealthGroupReportsQuery(
    { status: "PENDING" },
    { pollingInterval: 15000 },
  );

  const pendingReportsCount = useMemo(() => {
    if (!pendingReportsData) return 0;
    if (typeof pendingReportsData?.data?.totalCount === "number")
      return pendingReportsData.data.totalCount;
    if (typeof pendingReportsData?.totalCount === "number")
      return pendingReportsData.totalCount;
    const items = Array.isArray(pendingReportsData?.data?.items)
      ? pendingReportsData.data.items
      : Array.isArray(pendingReportsData?.items)
        ? pendingReportsData.items
        : Array.isArray(pendingReportsData?.data)
          ? pendingReportsData.data
          : Array.isArray(pendingReportsData)
            ? pendingReportsData
            : [];
    return items.length;
  }, [pendingReportsData]);

  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState<string[]>([]);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const [mounted, setMounted] = useState(false);

  const { data: meData, isLoading: isMeLoading } = useGetMeQuery(undefined);
  const loggedInUser = useSelector((state: any) => state.auth.user);
  const userMe = meData?.data || loggedInUser;

  const canViewTransactions = hasPermission("transactions:view", userMe);
  const { data: pendingManualWithdrawalsData } = useGetAdminWithdrawalsQuery(
    { provider: "MANUAL", status: "PENDING", limit: 50 },
    {
      skip: !canViewTransactions,
      pollingInterval: 30000,
      refetchOnFocus: true,
    },
  );

  const pendingManualWithdrawalsCount = useMemo(() => {
    if (!pendingManualWithdrawalsData) return 0;
    const inner =
      pendingManualWithdrawalsData?.data ?? pendingManualWithdrawalsData;
    if (typeof inner?.totalCount === "number") return inner.totalCount;
    if (typeof inner?.total === "number") return inner.total;
    if (typeof inner?.meta?.total === "number") return inner.meta.total;
    const items = Array.isArray(inner?.items)
      ? inner.items
      : Array.isArray(inner?.withdrawals)
        ? inner.withdrawals
        : Array.isArray(inner)
          ? inner
          : [];
    return items.length;
  }, [pendingManualWithdrawalsData]);

  // Trigger a live toast alert whenever new pending manual withdrawals arrive
  const prevPendingWithdrawalsRef = useRef<number | null>(null);
  useEffect(() => {
    if (!pendingManualWithdrawalsData) return;
    if (
      prevPendingWithdrawalsRef.current !== null &&
      pendingManualWithdrawalsCount > prevPendingWithdrawalsRef.current
    ) {
      const diff =
        pendingManualWithdrawalsCount - prevPendingWithdrawalsRef.current;
      toast.info(
        `${diff} new manual withdrawal request${diff === 1 ? "" : "s"} pending`,
        {
          description: `You now have ${pendingManualWithdrawalsCount} pending manual withdrawal${pendingManualWithdrawalsCount === 1 ? "" : "s"} awaiting payout.`,
          duration: 10000,
          action: {
            label: "View Withdrawals",
            onClick: () => router.push("/dashboard/users/withdrawals"),
          },
        },
      );
    }
    prevPendingWithdrawalsRef.current = pendingManualWithdrawalsCount;
  }, [pendingManualWithdrawalsCount, pendingManualWithdrawalsData, router]);

  const canReadKyc =
    hasPermission("kyc:read", userMe) || hasPermission("users:view", userMe);
  const { data: pendingKycData } = useGetKycProfilesQuery(
    { kycStatus: "PENDING", page: 1, limit: 1 },
    {
      skip: !canReadKyc,
      pollingInterval: 30000,
      refetchOnFocus: true,
    },
  );

  const pendingKycCount = useMemo(() => {
    if (!pendingKycData) return 0;
    return unwrapKycList(pendingKycData).totalCount;
  }, [pendingKycData]);

  // Trigger a live toast alert whenever new pending KYC submissions arrive
  const prevPendingKycRef = useRef<number | null>(null);
  useEffect(() => {
    if (!pendingKycData) return;
    if (
      prevPendingKycRef.current !== null &&
      pendingKycCount > prevPendingKycRef.current
    ) {
      const diff = pendingKycCount - prevPendingKycRef.current;
      toast.info(
        `${diff} new KYC verification${diff === 1 ? "" : "s"} pending`,
        {
          description: `You now have ${pendingKycCount} pending KYC submission${pendingKycCount === 1 ? "" : "s"} to review.`,
          duration: 10000,
          action: {
            label: "Review KYC",
            onClick: () => router.push("/dashboard/users/kyc"),
          },
        },
      );
    }
    prevPendingKycRef.current = pendingKycCount;
  }, [pendingKycCount, pendingKycData, router]);

  const userOpsPendingCount = pendingManualWithdrawalsCount + pendingKycCount;

  // Mount effect to eliminate SSR hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // /user/me now returns role/adminRole/allowedPages directly, so we only
  // need to wait for this one request to resolve before evaluating access.
  const isCheckingAccess = isMeLoading;

  // Route permission evaluation
  const isAllowed = checkRoutePermission(pathname, userMe);
  const isBlocked = mounted && !isCheckingAccess && !isAllowed;

  // Sync cache whenever the full user profile from API has allowedPages/permissions
  useEffect(() => {
    if (
      meData?.data &&
      (meData.data.allowedPages?.length > 0 ||
        meData.data.permissions?.length > 0 ||
        meData.data.customRoleId)
    ) {
      syncUserPermissionsCache(meData.data);
    }
  }, [meData]);

  const toggleExpand = (itemName: string) => {
    setExpandedItems((prev) =>
      prev.includes(itemName)
        ? prev.filter((i) => i !== itemName)
        : [...prev, itemName],
    );
  };

  const handeLogout = () => {
    setShowLogoutModal(false);
    localStorage.removeItem("token");
    localStorage.removeItem("adminRole");
    localStorage.removeItem("adminName");
    localStorage.removeItem("adminAllowedPages");
    localStorage.removeItem("adminPermissions");
    localStorage.removeItem("deniedPaths");
    window.location.href = "/login";
  };

  // Immediate landing redirect if user opens /dashboard without Overview permission
  useEffect(() => {
    if (
      mounted &&
      !isCheckingAccess &&
      pathname === "/dashboard" &&
      !checkRoutePermission("/dashboard", userMe)
    ) {
      const target = getFirstAllowedRoute(userMe);
      if (target && target !== "/dashboard") {
        router.replace(target);
      }
    }
  }, [mounted, isCheckingAccess, pathname, userMe, router]);

  return (
    <>
      <div className="flex h-dvh bg-surface overflow-hidden">
        {/* Sidebar for Desktop */}
        <aside className="hidden lg:flex w-[269px] h-[calc(100dvh-42px)] flex-col bg-white rounded-[20px] my-[21px] ml-[21px] mr-2 border border-border/50 shadow-sm shrink-0">
          <div className="px-8 pt-8 pb-2 flex items-center justify-center">
            <div className="relative w-full h-15">
              <Image
                src="/logo1.png"
                alt="Wealthconomy Logo"
                fill
                sizes="(max-width: 768px) 100vw, 269px"
                className="object-contain object-left"
                priority
                unoptimized
              />
            </div>
          </div>

          <nav className="flex-1 px-4 space-y-2 mt-1 overflow-y-auto">
            {sidebarItems.map((item) => {
              const isActive = pathname === item.href;
              const isChildActive = item.subItems?.some(
                (sub) => pathname === sub.href,
              );
              const isExpanded =
                expandedItems.includes(item.name) || isChildActive;

              return (
                <div key={item.name} className="space-y-1">
                  <Link
                    href={item.href}
                    onClick={(e) => {
                      if (item.hasDropdown) {
                        e.preventDefault();
                        toggleExpand(item.name);
                      }
                    }}
                    className={`flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 group ${
                      isActive || isChildActive
                        ? "bg-primary text-white shadow-md shadow-primary/10"
                        : "text-slate hover:bg-surface hover:text-primary"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <item.icon className="h-5 w-5" />
                      <span className="font-medium text-sm">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.name === "Support Centre" &&
                        totalSupportUnread > 0 && (
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                              isActive || isChildActive
                                ? "bg-white text-primary"
                                : "bg-primary text-white"
                            }`}
                          >
                            {totalSupportUnread}
                          </span>
                        )}
                      {item.name === "User Operations" &&
                        userOpsPendingCount > 0 && (
                          <span
                            title={[
                              pendingKycCount > 0
                                ? `${pendingKycCount} pending KYC`
                                : "",
                              pendingManualWithdrawalsCount > 0
                                ? `${pendingManualWithdrawalsCount} pending manual withdrawal(s)`
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" • ")}
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                              isActive || isChildActive
                                ? "bg-white text-primary"
                                : "bg-primary text-white"
                            }`}
                          >
                            {userOpsPendingCount}
                          </span>
                        )}
                      {item.name === "Group Reports" &&
                        pendingReportsCount > 0 && (
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                              isActive || isChildActive
                                ? "bg-white text-primary"
                                : "bg-primary text-white"
                            }`}
                          >
                            {pendingReportsCount}
                          </span>
                        )}
                      {item.hasDropdown && (
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      )}
                    </div>
                  </Link>

                  {item.hasDropdown && isExpanded && (
                    <div className="ml-9 space-y-1">
                      {item.subItems?.map((sub) => {
                        const isSubActive = pathname === sub.href;
                        return (
                          <Link
                            key={sub.name}
                            href={sub.href}
                            className={`flex items-center justify-between gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all duration-200 ${
                              isSubActive
                                ? "text-primary bg-primary/5 font-bold"
                                : "text-slate hover:text-primary hover:bg-surface"
                            }`}
                          >
                            <span className="flex items-center gap-3">
                              <sub.icon className="h-4 w-4" />
                              {sub.name}
                            </span>
                            {sub.name === "KYC Verification" &&
                              pendingKycCount > 0 && (
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-primary text-white">
                                  {pendingKycCount}
                                </span>
                              )}
                            {sub.name === "Withdrawals" &&
                              pendingManualWithdrawalsCount > 0 && (
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-primary text-white">
                                  {pendingManualWithdrawalsCount}
                                </span>
                              )}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="p-4 border-t border-border mt-auto">
            <Button
              variant="ghost"
              onClick={() => setShowLogoutModal(true)}
              className="w-full justify-start gap-3 text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl py-6 font-medium text-sm transition-colors cursor-pointer"
            >
              <LogOut className="h-5 w-5" />
              Log Out
            </Button>
          </div>
        </aside>

        {/* Mobile Sidebar Drawer */}
        {isSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden animate-in fade-in duration-300">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setIsSidebarOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 w-[280px] bg-white flex flex-col z-50 p-4 shadow-2xl animate-in slide-in-from-left duration-300">
              <div className="flex items-center justify-between px-4 py-2 mb-2">
                <div className="relative w-36 h-10">
                  <Image
                    src="/logo1.png"
                    alt="Wealthconomy Logo"
                    fill
                    className="object-contain object-left"
                    unoptimized
                  />
                </div>
                <button
                  onClick={() => setIsSidebarOpen(false)}
                  className="p-2 rounded-full hover:bg-surface text-slate"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-1 overflow-y-auto">
                {sidebarItems.map((item) => {
                  const isActive = pathname === item.href;
                  const isChildActive = item.subItems?.some(
                    (sub) => pathname === sub.href,
                  );
                  const isExpanded =
                    expandedItems.includes(item.name) || isChildActive;

                  return (
                    <div key={item.name} className="space-y-1">
                      <Link
                        href={item.href}
                        onClick={(e) => {
                          if (item.hasDropdown) {
                            e.preventDefault();
                            toggleExpand(item.name);
                          } else {
                            setIsSidebarOpen(false);
                          }
                        }}
                        className={`flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 group ${
                          isActive || isChildActive
                            ? "bg-primary text-white shadow-md shadow-primary/10"
                            : "text-slate hover:bg-surface hover:text-primary"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <item.icon className="h-5 w-5" />
                          <span className="font-medium text-sm">
                            {item.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.name === "Support Centre" &&
                            totalSupportUnread > 0 && (
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  isActive || isChildActive
                                    ? "bg-white text-primary"
                                    : "bg-primary text-white"
                                }`}
                              >
                                {totalSupportUnread}
                              </span>
                            )}
                          {item.name === "User Operations" &&
                            userOpsPendingCount > 0 && (
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  isActive || isChildActive
                                    ? "bg-white text-primary"
                                    : "bg-primary text-white"
                                }`}
                              >
                                {userOpsPendingCount}
                              </span>
                            )}
                          {item.name === "Group Reports" &&
                            pendingReportsCount > 0 && (
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  isActive || isChildActive
                                    ? "bg-white text-primary"
                                    : "bg-primary text-white"
                                }`}
                              >
                                {pendingReportsCount}
                              </span>
                            )}
                          {item.hasDropdown && (
                            <ChevronDown
                              className={`h-4 w-4 transition-transform duration-200 ${
                                isExpanded ? "rotate-180" : ""
                              }`}
                            />
                          )}
                        </div>
                      </Link>

                      {item.hasDropdown && isExpanded && (
                        <div className="ml-9 space-y-1">
                          {item.subItems?.map((sub) => {
                            const isSubActive = pathname === sub.href;
                            return (
                              <Link
                                key={sub.name}
                                href={sub.href}
                                onClick={() => setIsSidebarOpen(false)}
                                className={`flex items-center justify-between gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all duration-200 ${
                                  isSubActive
                                    ? "text-primary bg-primary/5 font-bold"
                                    : "text-slate hover:text-primary hover:bg-surface"
                                }`}
                              >
                                <span className="flex items-center gap-3">
                                  <sub.icon className="h-4 w-4" />
                                  {sub.name}
                                </span>
                                {sub.name === "KYC Verification" &&
                                  pendingKycCount > 0 && (
                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-primary text-white">
                                      {pendingKycCount}
                                    </span>
                                  )}
                                {sub.name === "Withdrawals" &&
                                  pendingManualWithdrawalsCount > 0 && (
                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-primary text-white">
                                      {pendingManualWithdrawalsCount}
                                    </span>
                                  )}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-border mt-auto">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setIsSidebarOpen(false);
                    setShowLogoutModal(true);
                  }}
                  className="w-full justify-start gap-3 text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl py-6 font-medium text-sm transition-colors cursor-pointer"
                >
                  <LogOut className="h-5 w-5" />
                  Log Out
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <DashboardHeader
            setIsSidebarOpen={setIsSidebarOpen}
            setShowLogoutModal={setShowLogoutModal}
          />
          <main
            id="main-scroll-container"
            className="flex-1 overflow-y-auto p-4 md:p-8 bg-surface flex flex-col"
          >
            {/* Show smooth loading spinner on initial mount or during route transition */}
            {!mounted || isCheckingAccess ? (
              <div className="flex-1 flex items-center justify-center min-h-[500px]">
                <div className="flex flex-col items-center gap-3 text-slate/40">
                  <div className="h-8 w-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                  <span className="text-xs font-medium">
                    Checking access...
                  </span>
                </div>
              </div>
            ) : isBlocked ? (
              <div className="flex-1 flex items-center justify-center min-h-[500px] p-6 animate-in fade-in duration-300">
                <div className="relative bg-white rounded-[28px] p-8 sm:p-12 w-full max-w-[480px] shadow-2xl border border-border/50 text-center space-y-6 animate-in zoom-in-95 duration-300">
                  <div className="h-20 w-20 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto shadow-inner">
                    <ShieldAlert className="h-10 w-10 text-red-500" />
                  </div>
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-50 text-red-600 rounded-full text-xs font-bold border border-red-100">
                      <span>Permission Required</span>
                    </div>
                    <h3 className="text-2xl font-bold font-outfit text-dark tracking-tight">
                      Access Restricted
                    </h3>
                    <p className="text-sm font-medium text-slate/60 leading-relaxed">
                      You do not have permission to view or modify this section.
                      Please select an authorized menu item from the sidebar or
                      contact your Super Administrator.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              children
            )}
          </main>
        </div>

        {/* Logout Confirmation Modal */}
        {showLogoutModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300">
            <div
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setShowLogoutModal(false)}
            />
            <div className="relative bg-white rounded-[24px] p-8 w-full max-w-[400px] shadow-2xl border border-border/50 space-y-6 animate-in zoom-in-95 duration-300">
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="h-16 w-16 rounded-full bg-red-50 flex items-center justify-center">
                  <LogOut className="h-8 w-8 text-red-500" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-bold font-outfit text-dark tracking-tight">
                    Log out of dashboard?
                  </h3>
                  <p className="text-sm font-medium text-slate/50">
                    Are you sure you want to log out? You will need to enter
                    your credentials to access the admin panel again.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="ghost"
                  onClick={() => setShowLogoutModal(false)}
                  className="h-12 rounded-xl border border-border/50 font-bold text-slate hover:bg-surface transition-all text-xs"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handeLogout}
                  className="h-12 rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold shadow-lg shadow-red-500/20 transition-all active:scale-95 text-xs"
                >
                  Log out
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
      <AdminChatWidget />
    </>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SocketProvider>
      <UnreadCountProvider>
        <NotificationProvider>
          <InterestDisbursementProvider>
            <DashboardLayoutContent>{children}</DashboardLayoutContent>
          </InterestDisbursementProvider>
        </NotificationProvider>
      </UnreadCountProvider>
    </SocketProvider>
  );
}
