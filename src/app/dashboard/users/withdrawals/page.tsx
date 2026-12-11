"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import {
  AlertCircle,
  ArrowUpFromLine,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  Filter,
  Loader2,
  RotateCw,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AdminWithdrawalItem,
  useGetAdminWithdrawalsQuery,
} from "@/lib/redux/features/paymentsApi";
import { useGetMeQuery } from "@/lib/redux/features/authApi";
import { hasPermission } from "@/lib/permissions";
import { formatKoboToNaira } from "@/lib/utils";
import {
  MarkWithdrawalPaidModal,
  RejectWithdrawalModal,
  WithdrawalDetailModal,
  WithdrawalProviderBadge,
  WithdrawalStatusBadge,
  getWithdrawalBankInfo,
  getWithdrawalUserInfo,
  isActionableWithdrawalStatus,
} from "@/components/dashboard/withdrawals/WithdrawalModals";

type QuickTab = "pending_manual" | "processing" | "paid" | "rejected" | "all";

const PROVIDERS = [
  { value: "", label: "All Providers" },
  { value: "MANUAL", label: "Manual" },
  { value: "PAGA", label: "Paga" },
  { value: "PAYSTACK", label: "Paystack" },
];

const STATUSES = [
  { value: "", label: "All Statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "PROCESSING", label: "Processing" },
  { value: "PAID", label: "Paid" },
  { value: "REJECTED", label: "Rejected" },
  { value: "FAILED", label: "Failed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const PERIODS = [
  { value: "", label: "All Time" },
  { value: "TODAY", label: "Today" },
  { value: "7D", label: "Last 7 Days" },
  { value: "30D", label: "Last 30 Days" },
  { value: "CUSTOM", label: "Custom Range" },
];

function extractWithdrawalsList(response: any): {
  items: AdminWithdrawalItem[];
  totalCount: number;
  nextCursor: string | null;
  hasNext: boolean;
} {
  const inner = response?.data ?? response;
  const items: AdminWithdrawalItem[] = Array.isArray(inner?.items)
    ? inner.items
    : Array.isArray(inner?.withdrawals)
    ? inner.withdrawals
    : Array.isArray(inner)
    ? inner
    : [];

  const totalCount =
    typeof inner?.totalCount === "number"
      ? inner.totalCount
      : typeof inner?.total === "number"
      ? inner.total
      : typeof inner?.meta?.total === "number"
      ? inner.meta.total
      : items.length;

  const nextCursor: string | null =
    inner?.nextCursor ?? inner?.meta?.nextCursor ?? null;
  const hasNext = Boolean(
    inner?.hasNext ?? inner?.meta?.hasNext ?? (nextCursor != null)
  );

  return { items, totalCount, nextCursor, hasNext };
}

export default function WithdrawalsManagementPage() {
  const router = useRouter();
  const { data: meData } = useGetMeQuery(undefined);
  const authUser = useSelector((state: any) => state.auth?.user);
  const currentUser = meData?.data || authUser;

  const canViewTransactions = hasPermission("transactions:view", currentUser);
  const canEditTransactions = hasPermission("transactions:edit", currentUser);

  // Quick tab & filters
  const [quickTab, setQuickTab] = useState<QuickTab>("pending_manual");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [provider, setProvider] = useState("MANUAL");
  const [status, setStatus] = useState("PENDING");
  const [period, setPeriod] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [limit, setLimit] = useState(20);

  // Cursor pagination
  const [cursorStack, setCursorStack] = useState<(string | undefined)[]>([]);
  const [currentCursor, setCurrentCursor] = useState<string | undefined>(
    undefined
  );

  // Modals & UI feedback
  const [detailTarget, setDetailTarget] = useState<AdminWithdrawalItem | null>(
    null
  );
  const [markPaidTarget, setMarkPaidTarget] =
    useState<AdminWithdrawalItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminWithdrawalItem | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setCursorStack([]);
      setCurrentCursor(undefined);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const resetPagination = () => {
    setCursorStack([]);
    setCurrentCursor(undefined);
  };

  const handleSelectQuickTab = (tab: QuickTab) => {
    setQuickTab(tab);
    resetPagination();
    if (tab === "pending_manual") {
      setProvider("MANUAL");
      setStatus("PENDING");
    } else if (tab === "processing") {
      setProvider("");
      setStatus("PROCESSING");
    } else if (tab === "paid") {
      setProvider("");
      setStatus("PAID");
    } else if (tab === "rejected") {
      setProvider("");
      setStatus("REJECTED");
    } else {
      setProvider("");
      setStatus("");
    }
  };

  const queryParams = useMemo(() => {
    const params: Record<string, any> = {
      limit,
      populate: "user,payoutAccount,portfolio",
    };
    if (provider) params.provider = provider;
    if (status) params.status = status;
    if (debouncedQ) params.q = debouncedQ;
    if (period) params.period = period;
    if (period === "CUSTOM") {
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;
    }
    if (currentCursor) params.after = currentCursor;
    return params;
  }, [limit, provider, status, debouncedQ, period, fromDate, toDate, currentCursor]);

  const {
    data: withdrawalsResponse,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetAdminWithdrawalsQuery(queryParams, {
    skip: !canViewTransactions,
    refetchOnMountOrArgChange: true,
  });

  // Live count of Pending Manual withdrawals for the prominent highlight tab
  const { data: pendingManualRes, refetch: refetchPendingCount } =
    useGetAdminWithdrawalsQuery(
      {
        provider: "MANUAL",
        status: "PENDING",
        limit: 50,
        populate: "user,payoutAccount",
      },
      {
        skip: !canViewTransactions,
        refetchOnMountOrArgChange: true,
      }
    );

  const { items: withdrawals, totalCount, nextCursor, hasNext } = useMemo(
    () => extractWithdrawalsList(withdrawalsResponse),
    [withdrawalsResponse]
  );

  const pendingManualSummary = useMemo(() => {
    const parsed = extractWithdrawalsList(pendingManualRes);
    const totalKobo = parsed.items.reduce(
      (sum, w) => sum + (Number(w.amountKobo ?? w.amount ?? 0) || 0),
      0
    );
    return {
      count: parsed.totalCount,
      totalKobo,
    };
  }, [pendingManualRes]);

  const handleRefreshAll = () => {
    refetch();
    refetchPendingCount();
  };

  const handleCopyAccount = async (accountNumber: string, idKey: string) => {
    if (!accountNumber) return;
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedId(idKey);
      toast.success("Account number copied!");
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error("Unable to copy account number");
    }
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setDebouncedQ("");
    setPeriod("");
    setFromDate("");
    setToDate("");
    handleSelectQuickTab("all");
  };

  if (!canViewTransactions) {
    return (
      <div className="bg-white rounded-[24px] p-12 border border-border/50 shadow-sm max-w-lg mx-auto my-12 text-center space-y-4">
        <div className="h-14 w-14 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold font-outfit text-dark">
          Permission Required
        </h2>
        <p className="text-xs font-medium text-slate/60 leading-relaxed">
          You need <span className="font-mono font-bold">transactions:view</span>{" "}
          permission to view platform withdrawals.
        </p>
      </div>
    );
  }

  const pageNumber = cursorStack.length + 1;

  return (
    <div className="bg-white rounded-[20px] p-6 md:p-10 border border-border/50 shadow-sm w-full max-w-[1240px] mx-auto flex flex-col gap-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/70 flex items-center justify-center">
              <ArrowUpFromLine className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold font-outfit text-dark tracking-tight">
              Withdrawals Management
            </h1>
          </div>
          <p className="text-slate/60 text-xs font-semibold mt-1">
            Review payout requests, settle manual bank withdrawals, or reject
            and release held funds.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleRefreshAll}
          disabled={isFetching}
          className="h-10 px-4 rounded-xl border-border/50 font-bold text-xs text-slate hover:bg-surface gap-2 cursor-pointer self-start md:self-auto"
        >
          <RotateCw
            className={`h-3.5 w-3.5 text-[#155D5F] ${
              isFetching ? "animate-spin" : ""
            }`}
          />
          Refresh
        </Button>
      </div>

      {/* Prominent Pending Manual Payouts Banner */}
      {pendingManualSummary.count > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-950">
                {pendingManualSummary.count} Pending Manual Withdrawal
                {pendingManualSummary.count === 1 ? "" : "s"} Awaiting Payout
              </p>
              <p className="text-xs font-medium text-amber-800/80">
                Pending queue total:{" "}
                <span className="font-extrabold tabular-nums">
                  {formatKoboToNaira(pendingManualSummary.totalKobo)}
                </span>{" "}
                &mdash; transfer from the company bank account, then mark each
                request as Paid.
              </p>
            </div>
          </div>
          {quickTab !== "pending_manual" && (
            <Button
              type="button"
              size="sm"
              onClick={() => handleSelectQuickTab("pending_manual")}
              className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold h-9 px-4 cursor-pointer shrink-0"
            >
              View Pending Manual
            </Button>
          )}
        </div>
      )}

      {/* Quick Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-surface/60 p-1.5 rounded-2xl border border-border/30 self-start">
        <button
          type="button"
          onClick={() => handleSelectQuickTab("pending_manual")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            quickTab === "pending_manual"
              ? "bg-white text-amber-700 shadow-sm border border-amber-200/70"
              : "text-slate/60 hover:text-dark hover:bg-white/60"
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          Pending Manual
          <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold tabular-nums">
            {pendingManualSummary.count}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectQuickTab("processing")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            quickTab === "processing"
              ? "bg-white text-blue-700 shadow-sm"
              : "text-slate/60 hover:text-dark hover:bg-white/60"
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          Processing
        </button>

        <button
          type="button"
          onClick={() => handleSelectQuickTab("paid")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            quickTab === "paid"
              ? "bg-white text-emerald-700 shadow-sm"
              : "text-slate/60 hover:text-dark hover:bg-white/60"
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          Paid
        </button>

        <button
          type="button"
          onClick={() => handleSelectQuickTab("rejected")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            quickTab === "rejected"
              ? "bg-white text-rose-700 shadow-sm"
              : "text-slate/60 hover:text-dark hover:bg-white/60"
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          Rejected
        </button>

        <button
          type="button"
          onClick={() => handleSelectQuickTab("all")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            quickTab === "all"
              ? "bg-white text-[#155D5F] shadow-sm"
              : "text-slate/60 hover:text-dark hover:bg-white/60"
          }`}
        >
          All Withdrawals
        </button>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-surface/50 border border-border/40 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[230px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate/40" />
            <Input
              type="text"
              placeholder="Search reference, reason, account number, bank name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-10 pr-4 h-10 bg-white border-border/40 rounded-xl text-xs font-medium shadow-none focus-visible:ring-primary/20"
            />
          </div>

          <select
            value={provider}
            onChange={(e) => {
              const val = e.target.value;
              setProvider(val);
              setQuickTab(
                val === "MANUAL" && status === "PENDING"
                  ? "pending_manual"
                  : "all"
              );
              resetPagination();
            }}
            aria-label="Filter by provider"
            className="h-10 rounded-xl bg-white border border-border/40 px-3 text-xs font-bold text-dark focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
          >
            {PROVIDERS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              const val = e.target.value;
              setStatus(val);
              if (val === "PENDING" && provider === "MANUAL") {
                setQuickTab("pending_manual");
              } else if (val === "PROCESSING" && !provider) {
                setQuickTab("processing");
              } else if (val === "PAID" && !provider) {
                setQuickTab("paid");
              } else if (val === "REJECTED" && !provider) {
                setQuickTab("rejected");
              } else {
                setQuickTab("all");
              }
              resetPagination();
            }}
            aria-label="Filter by status"
            className="h-10 rounded-xl bg-white border border-border/40 px-3 text-xs font-bold text-dark focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
          >
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              if (e.target.value !== "CUSTOM") {
                setFromDate("");
                setToDate("");
              }
              resetPagination();
            }}
            aria-label="Filter by period"
            className="h-10 rounded-xl bg-white border border-border/40 px-3 text-xs font-bold text-dark focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
          >
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          {(searchInput || provider || status || period) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="h-10 px-3 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Show All
            </Button>
          )}
        </div>

        {period === "CUSTOM" && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border/30">
            <div className="flex items-center gap-2 text-xs font-bold text-slate/60">
              <Calendar className="h-3.5 w-3.5 text-[#155D5F]" />
              <span>From:</span>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  resetPagination();
                }}
                className="h-9 w-40 bg-white border-border/40 rounded-lg text-xs font-semibold shadow-none"
              />
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-slate/60">
              <span>To:</span>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  resetPagination();
                }}
                className="h-9 w-40 bg-white border-border/40 rounded-lg text-xs font-semibold shadow-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border/40 overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-surface/60">
              <TableRow className="border-border/30 hover:bg-transparent">
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-4">
                  User
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-4">
                  Payout Bank Details
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-4 text-right">
                  Amount
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-4">
                  Provider
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-4">
                  Status
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-4">
                  Date
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-4 text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-16 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#155D5F] mx-auto mb-2" />
                    <p className="text-xs font-semibold text-slate/50">
                      Loading withdrawals...
                    </p>
                  </TableCell>
                </TableRow>
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-16 text-center">
                    <AlertCircle className="h-7 w-7 text-red-500 mx-auto mb-2" />
                    <p className="text-sm font-bold text-dark">
                      Failed to load withdrawals
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleRefreshAll}
                      className="mt-3 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Retry
                    </Button>
                  </TableCell>
                </TableRow>
              ) : withdrawals.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-16 text-center">
                    <Filter className="h-7 w-7 text-slate/25 mx-auto mb-2" />
                    <p className="text-sm font-bold text-dark">
                      No withdrawal requests found
                    </p>
                    <p className="text-xs text-slate/50 mt-1">
                      {quickTab === "pending_manual"
                        ? "You're all caught up — no pending manual withdrawals right now."
                        : "Try switching tabs or adjusting your filters."}
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                withdrawals.map((w) => {
                  const user = getWithdrawalUserInfo(w);
                  const bank = getWithdrawalBankInfo(w);
                  const amountRaw = w.amountKobo ?? w.amount ?? 0;
                  const isPendingManual =
                    String(w.provider || "").toUpperCase() === "MANUAL" &&
                    String(w.status || "").toUpperCase() === "PENDING";
                  const actionable =
                    canEditTransactions && isActionableWithdrawalStatus(w.status);
                  const timestamp = w.paidAt || w.createdAt;

                  return (
                    <TableRow
                      key={w.id}
                      className={`border-border/20 transition-colors ${
                        isPendingManual
                          ? "bg-amber-50/30 hover:bg-amber-50/60"
                          : "hover:bg-surface/40"
                      }`}
                    >
                      {/* User */}
                      <TableCell className="py-3.5 px-4">
                        <div
                          onClick={() =>
                            user.userId &&
                            router.push(`/dashboard/users/${user.userId}`)
                          }
                          className={`flex items-center gap-2.5 min-w-[160px] ${
                            user.userId ? "cursor-pointer group" : ""
                          }`}
                        >
                          <Avatar className="h-8 w-8 border border-border/30 shrink-0">
                            <AvatarImage src={user.avatar} />
                            <AvatarFallback className="bg-[#155D5F]/10 text-[#155D5F] text-[11px] font-bold">
                              {user.fullName.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-dark group-hover:text-[#155D5F] truncate max-w-[155px]">
                              {user.fullName}
                            </p>
                            <p className="text-[11px] font-medium text-slate/60 truncate max-w-[155px]">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      {/* Payout Bank Details */}
                      <TableCell className="py-3.5 px-4">
                        <div className="space-y-0.5 min-w-[190px]">
                          <div className="flex items-center gap-1.5">
                            <Building2 className="h-3 w-3 text-slate/40 shrink-0" />
                            <span className="text-xs font-bold text-dark truncate max-w-[170px]">
                              {bank.bankName}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-extrabold text-[#155D5F] tracking-wide">
                              {bank.accountNumber || "—"}
                            </span>
                            {bank.accountNumber && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyAccount(bank.accountNumber, w.id)
                                }
                                className="text-slate/40 hover:text-[#155D5F] cursor-pointer"
                                title="Copy account number"
                              >
                                {copiedId === w.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                          <p className="text-[10px] font-semibold text-slate/60 truncate max-w-[190px]">
                            {bank.accountName}
                          </p>
                        </div>
                      </TableCell>

                      {/* Amount */}
                      <TableCell className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className="text-xs font-extrabold text-dark tabular-nums">
                          {formatKoboToNaira(amountRaw)}
                        </span>
                      </TableCell>

                      {/* Provider */}
                      <TableCell className="py-3.5 px-4 whitespace-nowrap">
                        <WithdrawalProviderBadge provider={w.provider} />
                      </TableCell>

                      {/* Status */}
                      <TableCell className="py-3.5 px-4 whitespace-nowrap">
                        <WithdrawalStatusBadge status={w.status} />
                      </TableCell>

                      {/* Date */}
                      <TableCell className="py-3.5 px-4 whitespace-nowrap">
                        <span className="text-[11px] font-semibold text-slate/70">
                          {timestamp
                            ? format(new Date(timestamp), "dd MMM yyyy, HH:mm")
                            : "—"}
                        </span>
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDetailTarget(w)}
                            className="h-8 px-2.5 rounded-lg text-[11px] font-bold border-border/40 text-dark hover:bg-surface cursor-pointer gap-1"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Button>
                          {actionable && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => setMarkPaidTarget(w)}
                                className="h-8 px-2.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer gap-1 shadow-none"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Mark Paid
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setRejectTarget(w)}
                                className="h-8 px-2.5 rounded-lg text-[11px] font-bold border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer gap-1"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3.5 border-t border-border/30 bg-surface/30 text-xs font-bold text-slate/60">
          <div className="flex items-center gap-3">
            <span>
              Page {pageNumber} &bull; {withdrawals.length} record(s)
              {totalCount > withdrawals.length ? ` of ${totalCount}` : ""}
            </span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                resetPagination();
              }}
              aria-label="Rows per page"
              className="bg-white border border-border/40 rounded-lg px-2 py-1 text-xs font-bold text-dark"
            >
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cursorStack.length === 0 || isFetching}
              onClick={() => {
                const prevStack = [...cursorStack];
                const prevCursor = prevStack.pop();
                setCursorStack(prevStack);
                setCurrentCursor(prevCursor);
              }}
              className="h-8 px-3 rounded-lg text-[11px] font-bold gap-1 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!hasNext || !nextCursor || isFetching}
              onClick={() => {
                if (!nextCursor) return;
                setCursorStack((prev) => [...prev, currentCursor]);
                setCurrentCursor(nextCursor);
              }}
              className="h-8 px-3 rounded-lg text-[11px] font-bold gap-1 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Withdrawal Detail Modal */}
      <WithdrawalDetailModal
        withdrawalId={detailTarget?.id || null}
        fallbackItem={detailTarget}
        canEdit={canEditTransactions}
        onClose={() => setDetailTarget(null)}
        onRequestMarkPaid={(item) => setMarkPaidTarget(item)}
        onRequestReject={(item) => setRejectTarget(item)}
      />

      {/* Mark Paid Confirmation Modal */}
      <MarkWithdrawalPaidModal
        withdrawal={markPaidTarget}
        onClose={() => setMarkPaidTarget(null)}
        onSuccess={() => {
          handleRefreshAll();
          setDetailTarget(null);
        }}
      />

      {/* Reject Withdrawal Confirmation Modal */}
      <RejectWithdrawalModal
        withdrawal={rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSuccess={() => {
          handleRefreshAll();
          setDetailTarget(null);
        }}
      />
    </div>
  );
}
