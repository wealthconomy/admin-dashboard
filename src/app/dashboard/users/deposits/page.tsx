"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import {
  AlertCircle,
  ArrowDownToLine,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  FileImage,
  Filter,
  Loader2,
  RotateCw,
  Search,
  ShieldAlert,
  User as UserIcon,
  Wallet,
  X,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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
  AdminDepositItem,
  useGetAdminDepositsQuery,
} from "@/lib/redux/features/paymentsApi";
import { useGetMeQuery } from "@/lib/redux/features/authApi";
import { hasPermission } from "@/lib/permissions";
import { formatKoboToNaira } from "@/lib/utils";

const PROVIDERS = [
  { value: "", label: "All Providers" },
  { value: "MANUAL", label: "Manual" },
  { value: "PAGA", label: "Paga" },
  { value: "PAYSTACK", label: "Paystack" },
];

const STATUSES = [
  { value: "", label: "All Statuses" },
  { value: "SUCCEEDED", label: "Succeeded" },
  { value: "PENDING", label: "Pending" },
  { value: "FAILED", label: "Failed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const PURPOSES = [
  { value: "", label: "All Purposes" },
  { value: "WALLET_TOPUP", label: "Wallet Top-up" },
  { value: "ORDER", label: "Order" },
  { value: "WITHDRAWAL", label: "Withdrawal" },
  { value: "REFUND", label: "Refund" },
  { value: "OTHER", label: "Other" },
];

const PERIODS = [
  { value: "", label: "All Time" },
  { value: "TODAY", label: "Today" },
  { value: "7D", label: "Last 7 Days" },
  { value: "30D", label: "Last 30 Days" },
  { value: "CUSTOM", label: "Custom Range" },
];

function extractDepositsList(response: any): {
  items: AdminDepositItem[];
  totalCount: number;
  nextCursor: string | null;
  hasNext: boolean;
} {
  const inner = response?.data ?? response;
  const items: AdminDepositItem[] = Array.isArray(inner?.items)
    ? inner.items
    : Array.isArray(inner?.deposits)
    ? inner.deposits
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

function getUserDisplay(deposit: AdminDepositItem) {
  const u = deposit.user;
  const firstName = u?.firstName || "";
  const lastName = u?.lastName || "";
  const fullName =
    `${firstName} ${lastName}`.trim() || u?.name || "Unknown User";
  const email = u?.email || "—";
  const avatar = u?.imageUrl || u?.avatarUrl || u?.avatar || "";
  const userId = deposit.userId || u?.id || "";
  return { fullName, email, avatar, userId };
}

function getReceiptUrl(deposit: AdminDepositItem): string | null {
  const url =
    deposit.receiptUrl ||
    deposit.metadata?.receiptUrl ||
    deposit.metadata?.receipt_url ||
    null;
  return typeof url === "string" && url.trim() ? url.trim() : null;
}

function getNote(deposit: AdminDepositItem): string | null {
  const note =
    deposit.note ||
    deposit.adminNote ||
    deposit.metadata?.note ||
    deposit.metadata?.adminNote ||
    null;
  return typeof note === "string" && note.trim() ? note.trim() : null;
}

function ProviderBadge({ provider }: { provider?: string }) {
  const normalized = String(provider || "UNKNOWN").toUpperCase();
  if (normalized === "MANUAL") {
    return (
      <Badge className="bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-none gap-1 items-center">
        <Building2 className="h-3 w-3 text-amber-600" />
        MANUAL
      </Badge>
    );
  }
  if (normalized === "PAGA") {
    return (
      <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-none gap-1 items-center">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        PAGA
      </Badge>
    );
  }
  if (normalized === "PAYSTACK") {
    return (
      <Badge className="bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-none gap-1 items-center">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
        PAYSTACK
      </Badge>
    );
  }
  return (
    <Badge className="bg-slate-100 text-slate-600 border border-slate-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-none">
      {normalized}
    </Badge>
  );
}

function DepositStatusBadge({ status }: { status?: string }) {
  const s = String(status || "").toUpperCase();
  const map: Record<string, { cls: string; dot: string; label: string }> = {
    SUCCEEDED: {
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dot: "bg-emerald-500",
      label: "Succeeded",
    },
    PENDING: {
      cls: "bg-amber-50 text-amber-700 border-amber-200",
      dot: "bg-amber-500",
      label: "Pending",
    },
    FAILED: {
      cls: "bg-red-50 text-red-600 border-red-200",
      dot: "bg-red-500",
      label: "Failed",
    },
    CANCELLED: {
      cls: "bg-slate-100 text-slate-600 border-slate-200",
      dot: "bg-slate-400",
      label: "Cancelled",
    },
  };
  const style = map[s] || {
    cls: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
    label: s || "Unknown",
  };

  return (
    <Badge
      className={`${style.cls} border px-2.5 py-0.5 rounded-full gap-1.5 font-bold text-[10px] shadow-none inline-flex items-center whitespace-nowrap`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </Badge>
  );
}

function formatPurpose(purpose?: string) {
  if (!purpose) return "—";
  return purpose
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function DepositsManagementPage() {
  const router = useRouter();
  const { data: meData } = useGetMeQuery(undefined);
  const authUser = useSelector((state: any) => state.auth?.user);
  const canViewTransactions = hasPermission(
    "transactions:view",
    meData?.data || authUser
  );

  // Filters
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [provider, setProvider] = useState("");
  const [status, setStatus] = useState("");
  const [purpose, setPurpose] = useState("");
  const [period, setPeriod] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [limit, setLimit] = useState(20);

  // Cursor pagination
  const [cursorStack, setCursorStack] = useState<(string | undefined)[]>([]);
  const [currentCursor, setCurrentCursor] = useState<string | undefined>(
    undefined
  );

  // Detail & Receipt modal state
  const [selectedDeposit, setSelectedDeposit] =
    useState<AdminDepositItem | null>(null);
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

  const queryParams = useMemo(() => {
    const params: Record<string, any> = {
      limit,
      populate: "user,wallet",
    };
    if (provider) params.provider = provider;
    if (status) params.status = status;
    if (purpose) params.purpose = purpose;
    if (debouncedQ) params.q = debouncedQ;
    if (period) params.period = period;
    if (period === "CUSTOM") {
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;
    }
    if (currentCursor) params.after = currentCursor;
    return params;
  }, [
    limit,
    provider,
    status,
    purpose,
    debouncedQ,
    period,
    fromDate,
    toDate,
    currentCursor,
  ]);

  const {
    data: depositsResponse,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetAdminDepositsQuery(queryParams, {
    skip: !canViewTransactions,
    refetchOnMountOrArgChange: true,
  });

  const { items: deposits, totalCount, nextCursor, hasNext } = useMemo(
    () => extractDepositsList(depositsResponse),
    [depositsResponse]
  );

  // Page summary metrics
  const pageStats = useMemo(() => {
    let manualCount = 0;
    let succeededKobo = 0;
    deposits.forEach((d) => {
      if (String(d.provider || "").toUpperCase() === "MANUAL") manualCount += 1;
      if (String(d.status || "").toUpperCase() === "SUCCEEDED") {
        succeededKobo += Number(d.amountKobo ?? d.amount ?? 0) || 0;
      }
    });
    return { manualCount, succeededKobo };
  }, [deposits]);

  const hasActiveFilters = Boolean(
    searchInput || provider || status || purpose || period || fromDate || toDate
  );

  const handleClearFilters = () => {
    setSearchInput("");
    setDebouncedQ("");
    setProvider("");
    setStatus("");
    setPurpose("");
    setPeriod("");
    setFromDate("");
    setToDate("");
    resetPagination();
  };

  const handleCopyText = async (text: string, idKey: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(idKey);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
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
          permission to view platform deposits.
        </p>
      </div>
    );
  }

  const pageNumber = cursorStack.length + 1;

  return (
    <div className="bg-white rounded-[20px] p-6 md:p-10 border border-border/50 shadow-sm w-full max-w-[1200px] mx-auto flex flex-col gap-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#155D5F]/10 text-[#155D5F] flex items-center justify-center">
              <ArrowDownToLine className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold font-outfit text-dark tracking-tight">
              Deposits Management
            </h1>
          </div>
          <p className="text-slate/60 text-xs font-semibold mt-1">
            Monitor incoming wallet top-ups across Manual Bank Transfers, Paga,
            and Paystack.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-10 px-4 rounded-xl border-border/50 font-bold text-xs text-slate hover:bg-surface gap-2 cursor-pointer"
          >
            <RotateCw
              className={`h-3.5 w-3.5 text-[#155D5F] ${
                isFetching ? "animate-spin" : ""
              }`}
            />
            Refresh
          </Button>
          <Button
            type="button"
            onClick={() => router.push("/dashboard/users")}
            className="h-10 px-4 rounded-xl bg-[#155D5F] hover:bg-[#155D5F]/90 text-white font-bold text-xs gap-2 cursor-pointer shadow-sm"
          >
            <Wallet className="h-3.5 w-3.5" />
            Credit a User Wallet
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-[#F2FFFF] border border-[#155D5F]/20 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#155D5F]/70 block">
              Showing Deposits
            </span>
            <p className="text-2xl font-bold font-outfit text-[#155D5F] mt-1 tabular-nums">
              {isLoading ? "—" : deposits.length}
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate/60">
            {totalCount > deposits.length ? `of ${totalCount} total` : "current page"}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/70 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700/80 block">
              Manual Deposits (Page)
            </span>
            <p className="text-2xl font-bold font-outfit text-amber-800 mt-1 tabular-nums">
              {isLoading ? "—" : pageStats.manualCount}
            </p>
          </div>
          <Building2 className="h-6 w-6 text-amber-500/70" />
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/70 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700/80 block">
              Succeeded Volume (Page)
            </span>
            <p className="text-2xl font-bold font-outfit text-emerald-800 mt-1 tabular-nums">
              {isLoading ? "—" : formatKoboToNaira(pageStats.succeededKobo)}
            </p>
          </div>
          <ArrowDownToLine className="h-6 w-6 text-emerald-500/70" />
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-surface/50 border border-border/40 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate/40" />
            <Input
              type="text"
              placeholder="Search reference, idempotency key, user name or email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-10 pr-4 h-10 bg-white border-border/40 rounded-xl text-xs font-medium shadow-none focus-visible:ring-primary/20"
            />
          </div>

          {/* Provider */}
          <select
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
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

          {/* Status */}
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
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

          {/* Purpose */}
          <select
            value={purpose}
            onChange={(e) => {
              setPurpose(e.target.value);
              resetPagination();
            }}
            aria-label="Filter by purpose"
            className="h-10 rounded-xl bg-white border border-border/40 px-3 text-xs font-bold text-dark focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
          >
            {PURPOSES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          {/* Period */}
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

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="h-10 px-3 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>

        {/* Custom Date Range */}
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
          <Table className="w-full">
            <TableHeader className="bg-surface/60">
              <TableRow className="border-border/30 hover:bg-transparent">
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3">
                  User
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3 text-right">
                  Amount
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3">
                  Provider
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3">
                  Status
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3">
                  Reference &amp; Date
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3 text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-16 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#155D5F] mx-auto mb-2" />
                    <p className="text-xs font-semibold text-slate/50">
                      Loading deposits...
                    </p>
                  </TableCell>
                </TableRow>
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-16 text-center">
                    <AlertCircle className="h-7 w-7 text-red-500 mx-auto mb-2" />
                    <p className="text-sm font-bold text-dark">
                      Failed to load deposits
                    </p>
                    <p className="text-xs text-slate/50 mt-1">
                      Check your network or try refreshing.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => refetch()}
                      className="mt-3 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Retry
                    </Button>
                  </TableCell>
                </TableRow>
              ) : deposits.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-16 text-center">
                    <Filter className="h-7 w-7 text-slate/25 mx-auto mb-2" />
                    <p className="text-sm font-bold text-dark">
                      No deposits found
                    </p>
                    <p className="text-xs text-slate/50 mt-1">
                      {hasActiveFilters
                        ? "Try adjusting or clearing your filters."
                        : "Deposits will appear here once users fund their wallets."}
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                deposits.map((deposit) => {
                  const { fullName, email, avatar, userId } =
                    getUserDisplay(deposit);
                  const refText =
                    deposit.providerRef ||
                    deposit.reference ||
                    deposit.idempotencyKey ||
                    deposit.id;
                  const receipt = getReceiptUrl(deposit);
                  const timestamp = deposit.paidAt || deposit.createdAt;
                  const amountRaw = deposit.amountKobo ?? deposit.amount ?? 0;

                  return (
                    <TableRow
                      key={deposit.id}
                      className="border-border/20 hover:bg-surface/40 transition-colors"
                    >
                      {/* User */}
                      <TableCell className="py-3 px-3">
                        <div
                          onClick={() =>
                            userId && router.push(`/dashboard/users/${userId}`)
                          }
                          className={`flex items-center gap-2.5 ${
                            userId ? "cursor-pointer group" : ""
                          }`}
                        >
                          <Avatar className="h-8 w-8 border border-border/30 shrink-0">
                            <AvatarImage src={avatar} />
                            <AvatarFallback className="bg-[#155D5F]/10 text-[#155D5F] text-[11px] font-bold">
                              {fullName.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-dark group-hover:text-[#155D5F] truncate max-w-[165px]">
                              {fullName}
                            </p>
                            <p className="text-[11px] font-medium text-slate/60 truncate max-w-[165px]">
                              {email}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      {/* Amount */}
                      <TableCell className="py-3 px-3 text-right whitespace-nowrap">
                        <span className="text-xs font-extrabold text-dark tabular-nums">
                          {formatKoboToNaira(amountRaw)}
                        </span>
                      </TableCell>

                      {/* Provider */}
                      <TableCell className="py-3 px-3 whitespace-nowrap">
                        <ProviderBadge provider={deposit.provider} />
                      </TableCell>

                      {/* Status */}
                      <TableCell className="py-3 px-3 whitespace-nowrap">
                        <DepositStatusBadge status={deposit.status} />
                      </TableCell>

                      {/* Reference & Date (compact stacked) */}
                      <TableCell className="py-3 px-3">
                        <div className="flex flex-col gap-0.5 max-w-[175px]">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="font-mono text-[11px] font-semibold text-dark truncate"
                              title={refText}
                            >
                              {refText}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyText(refText, deposit.id)}
                              className="text-slate/40 hover:text-[#155D5F] shrink-0 cursor-pointer"
                              title="Copy reference"
                            >
                              {copiedId === deposit.id ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                          <span className="text-[10px] font-medium text-slate/60 whitespace-nowrap">
                            {timestamp
                              ? format(new Date(timestamp), "dd MMM yyyy, HH:mm")
                              : "—"}
                          </span>
                        </div>
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {receipt && (
                            <a
                              href={receipt}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center h-7 w-7 rounded-lg bg-[#E8F3F3] text-[#155D5F] hover:bg-[#155D5F] hover:text-white transition-colors"
                              title="Open receipt"
                            >
                              <FileImage className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedDeposit(deposit)}
                            className="h-7 px-2.5 rounded-lg text-[11px] font-bold border-border/40 text-dark hover:bg-surface cursor-pointer gap-1"
                          >
                            <Eye className="h-3 w-3" />
                            Details
                          </Button>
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
              Page {pageNumber} &bull; {deposits.length} record(s)
              {totalCount > deposits.length ? ` of ${totalCount}` : ""}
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

      {/* Deposit Detail Modal */}
      {selectedDeposit && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setSelectedDeposit(null)}
        >
          <div
            className="bg-white rounded-[24px] w-full max-w-lg shadow-2xl border border-border/50 overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-border/40 flex items-center justify-between bg-surface/30">
              <div className="flex items-center gap-2.5">
                <h3 className="text-base font-bold font-outfit text-dark">
                  Deposit Details
                </h3>
                <ProviderBadge provider={selectedDeposit.provider} />
              </div>
              <button
                type="button"
                onClick={() => setSelectedDeposit(null)}
                className="h-8 w-8 rounded-full flex items-center justify-center text-slate/50 hover:text-dark hover:bg-surface cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              <div className="p-4 rounded-2xl bg-[#F2FFFF] border border-[#155D5F]/20 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate/50 block">
                    Deposit Amount
                  </span>
                  <span className="text-2xl font-extrabold font-outfit text-[#155D5F] tabular-nums">
                    {formatKoboToNaira(
                      selectedDeposit.amountKobo ?? selectedDeposit.amount ?? 0
                    )}
                  </span>
                </div>
                <DepositStatusBadge status={selectedDeposit.status} />
              </div>

              {(() => {
                const { fullName, email, userId } =
                  getUserDisplay(selectedDeposit);
                const receipt = getReceiptUrl(selectedDeposit);
                const note = getNote(selectedDeposit);
                return (
                  <div className="rounded-2xl border border-border/40 divide-y divide-border/25">
                    <div className="flex items-center justify-between px-4 py-3 gap-4">
                      <span className="text-slate/60 font-semibold">User</span>
                      <div className="text-right">
                        <p className="font-bold text-dark">{fullName}</p>
                        <p className="text-[11px] text-slate/60">{email}</p>
                        {userId && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDeposit(null);
                              router.push(`/dashboard/users/${userId}`);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#155D5F] hover:underline mt-0.5 cursor-pointer"
                          >
                            <UserIcon className="h-3 w-3" />
                            View Profile
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between px-4 py-3 gap-4">
                      <span className="text-slate/60 font-semibold">
                        Provider Reference
                      </span>
                      <span className="font-mono font-bold text-dark text-right break-all">
                        {selectedDeposit.providerRef ||
                          selectedDeposit.reference ||
                          "—"}
                      </span>
                    </div>

                    {selectedDeposit.idempotencyKey && (
                      <div className="flex items-center justify-between px-4 py-3 gap-4">
                        <span className="text-slate/60 font-semibold">
                          Idempotency Key
                        </span>
                        <span className="font-mono font-semibold text-dark text-right break-all">
                          {selectedDeposit.idempotencyKey}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between px-4 py-3">
                      <span className="text-slate/60 font-semibold">
                        Purpose / Channel
                      </span>
                      <span className="font-bold text-dark">
                        {formatPurpose(selectedDeposit.purpose)} &bull;{" "}
                        {selectedDeposit.channel || "—"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between px-4 py-3">
                      <span className="text-slate/60 font-semibold">
                        Paid / Created At
                      </span>
                      <span className="font-semibold text-dark">
                        {selectedDeposit.paidAt || selectedDeposit.createdAt
                          ? format(
                              new Date(
                                (selectedDeposit.paidAt ||
                                  selectedDeposit.createdAt) as string
                              ),
                              "dd MMM yyyy, HH:mm:ss"
                            )
                          : "—"}
                      </span>
                    </div>

                    {note && (
                      <div className="flex items-start justify-between px-4 py-3 gap-4">
                        <span className="text-slate/60 font-semibold shrink-0">
                          Admin Note
                        </span>
                        <span className="font-medium text-dark text-right">
                          {note}
                        </span>
                      </div>
                    )}

                    {receipt && (
                      <div className="px-4 py-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-slate/60 font-semibold">
                            Receipt Attachment
                          </span>
                          <a
                            href={receipt}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#155D5F] hover:underline"
                          >
                            Open Full Size <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        {/\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(receipt) && (
                          <img
                            src={receipt}
                            alt="Deposit receipt"
                            className="w-full max-h-56 object-contain rounded-xl border border-border/40 bg-surface/40"
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="px-6 py-4 border-t border-border/40 flex justify-end bg-surface/20">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedDeposit(null)}
                className="rounded-xl text-xs font-bold px-5 h-9 cursor-pointer"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
