"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import {
  AlertCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Loader2,
  RotateCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { format } from "date-fns";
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
  useGetKycProfilesQuery,
  useGetUsersQuery,
} from "@/lib/redux/features/usersApi";
import { useGetMeQuery } from "@/lib/redux/features/authApi";
import { hasPermission } from "@/lib/permissions";
import {
  KycProfileData,
  getTierBadgeConfig,
  unwrapKycList,
} from "@/components/dashboard/kyc/kycUtils";

type QuickTab =
  | "all"
  | "tier1_pending"
  | "tier2_pending"
  | "tier3_pending"
  | "pending"
  | "verified"
  | "rejected";

const TIER_STATUS_OPTIONS = [
  { value: "", label: "Any Status" },
  { value: "PENDING", label: "Pending" },
  { value: "VERIFIED", label: "Verified" },
  { value: "REJECTED", label: "Rejected" },
  { value: "NOT_STARTED", label: "Not Started" },
];

const LEVEL_OPTIONS = [
  { value: "", label: "All Levels" },
  { value: "1", label: "Level 1" },
  { value: "2", label: "Level 2" },
  { value: "3", label: "Level 3" },
];

const PERIODS = [
  { value: "", label: "All Time" },
  { value: "TODAY", label: "Today" },
  { value: "7D", label: "Last 7 Days" },
  { value: "30D", label: "Last 30 Days" },
  { value: "CUSTOM", label: "Custom Range" },
];

function MiniTierBadge({ status }: { status?: string | null }) {
  const cfg = getTierBadgeConfig(status);
  return (
    <Badge
      className={`${cfg.className} border px-2 py-0.5 rounded-full gap-1 font-bold text-[10px] shadow-none inline-flex items-center whitespace-nowrap`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotClass}`} />
      {cfg.label}
    </Badge>
  );
}

function getProfileUser(
  profile: KycProfileData,
  userMap: Map<string, any>
) {
  const nestedUser =
    profile.user ||
    (profile as any).customer ||
    (profile as any).userProfile ||
    {};

  const userId = String(
    profile.userId ||
      (profile as any).user_id ||
      nestedUser?.id ||
      nestedUser?._id ||
      ""
  );
  const rawEmail = String(
    nestedUser?.email || (profile as any).email || ""
  ).trim();

  const matchedUser =
    (userId ? userMap.get(userId) : undefined) ||
    (rawEmail ? userMap.get(rawEmail.toLowerCase()) : undefined) ||
    {};

  const firstName =
    nestedUser?.firstName ||
    nestedUser?.first_name ||
    (profile as any).firstName ||
    (profile as any).first_name ||
    matchedUser?.firstName ||
    matchedUser?.first_name ||
    "";
  const lastName =
    nestedUser?.lastName ||
    nestedUser?.last_name ||
    (profile as any).lastName ||
    (profile as any).last_name ||
    matchedUser?.lastName ||
    matchedUser?.last_name ||
    "";

  const email =
    rawEmail ||
    matchedUser?.email ||
    "—";

  const fullName =
    `${firstName} ${lastName}`.trim() ||
    nestedUser?.name ||
    nestedUser?.fullName ||
    (profile as any).name ||
    (profile as any).fullName ||
    matchedUser?.name ||
    matchedUser?.fullName ||
    (email !== "—" ? email : "Unknown User");

  const avatar =
    nestedUser?.imageUrl ||
    nestedUser?.avatarUrl ||
    nestedUser?.avatar ||
    (profile as any).imageUrl ||
    (profile as any).avatarUrl ||
    matchedUser?.imageUrl ||
    matchedUser?.avatarUrl ||
    matchedUser?.avatar ||
    "";

  return {
    fullName,
    email,
    avatar,
    userId: userId || String(matchedUser?.id || matchedUser?._id || ""),
  };
}

export default function KycVerificationQueuePage() {
  const router = useRouter();
  const { data: meData } = useGetMeQuery(undefined);
  const authUser = useSelector((state: any) => state.auth?.user);
  const currentAdmin = meData?.data || authUser;

  const canReadKyc =
    hasPermission("kyc:read", currentAdmin) ||
    hasPermission("users:view", currentAdmin);

  const [quickTab, setQuickTab] = useState<QuickTab>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [tier1Status, setTier1Status] = useState("");
  const [tier2Status, setTier2Status] = useState("");
  const [tier3Status, setTier3Status] = useState("");
  const [kycStatus, setKycStatus] = useState("");
  const [kycLevel, setKycLevel] = useState("");
  const [period, setPeriod] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleQuickTab = (tab: QuickTab) => {
    setQuickTab(tab);
    setPage(1);
    setTier1Status("");
    setTier2Status("");
    setTier3Status("");
    setKycStatus("");
    setKycLevel("");
    if (tab === "tier1_pending") setTier1Status("PENDING");
    else if (tab === "tier2_pending") setTier2Status("PENDING");
    else if (tab === "tier3_pending") setTier3Status("PENDING");
    else if (tab === "pending") setKycStatus("PENDING");
    else if (tab === "verified") setKycStatus("VERIFIED");
    else if (tab === "rejected") setKycStatus("REJECTED");
  };

  const queryParams = useMemo(() => {
    const params: Record<string, any> = {
      page,
      limit,
      populate: "user",
    };
    if (debouncedQ) params.q = debouncedQ;
    if (tier1Status) params.tier1Status = tier1Status;
    if (tier2Status) params.tier2Status = tier2Status;
    if (tier3Status) params.tier3Status = tier3Status;
    if (kycStatus) params.kycStatus = kycStatus;
    if (kycLevel) params.kycLevel = Number(kycLevel);
    if (period) params.period = period;
    if (period === "CUSTOM") {
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;
    }
    return params;
  }, [
    page,
    limit,
    debouncedQ,
    tier1Status,
    tier2Status,
    tier3Status,
    kycStatus,
    kycLevel,
    period,
    fromDate,
    toDate,
  ]);

  const {
    data: kycResponse,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetKycProfilesQuery(queryParams, {
    skip: !canReadKyc,
    refetchOnMountOrArgChange: true,
  });

  const { data: allUsersData } = useGetUsersQuery(
    { limit: 500 },
    { skip: !canReadKyc }
  );

  const userMap = useMemo(() => {
    const map = new Map<string, any>();
    const rawList = Array.isArray(allUsersData)
      ? allUsersData
      : Array.isArray(allUsersData?.data)
      ? allUsersData.data
      : Array.isArray(allUsersData?.data?.items)
      ? allUsersData.data.items
      : Array.isArray(allUsersData?.items)
      ? allUsersData.items
      : [];

    rawList.forEach((u: any) => {
      if (u?.id) map.set(String(u.id), u);
      if (u?._id) map.set(String(u._id), u);
      if (u?.userId) map.set(String(u.userId), u);
      if (u?.email) map.set(String(u.email).toLowerCase(), u);
    });
    return map;
  }, [allUsersData]);

  const { items, totalCount, totalPages } = useMemo(
    () => unwrapKycList(kycResponse),
    [kycResponse]
  );

  // Quick live counts for pending tier badges
  const { data: t1PendingRes } = useGetKycProfilesQuery(
    { tier1Status: "PENDING", page: 1, limit: 1 },
    { skip: !canReadKyc }
  );
  const { data: t2PendingRes } = useGetKycProfilesQuery(
    { tier2Status: "PENDING", page: 1, limit: 1 },
    { skip: !canReadKyc }
  );
  const { data: t3PendingRes } = useGetKycProfilesQuery(
    { tier3Status: "PENDING", page: 1, limit: 1 },
    { skip: !canReadKyc }
  );

  const t1PendingCount = useMemo(
    () => unwrapKycList(t1PendingRes).totalCount,
    [t1PendingRes]
  );
  const t2PendingCount = useMemo(
    () => unwrapKycList(t2PendingRes).totalCount,
    [t2PendingRes]
  );
  const t3PendingCount = useMemo(
    () => unwrapKycList(t3PendingRes).totalCount,
    [t3PendingRes]
  );

  const hasActiveFilters = Boolean(
    searchInput ||
      tier1Status ||
      tier2Status ||
      tier3Status ||
      kycStatus ||
      kycLevel ||
      period ||
      fromDate ||
      toDate
  );

  const handleReset = () => {
    setSearchInput("");
    setDebouncedQ("");
    setPeriod("");
    setFromDate("");
    setToDate("");
    handleQuickTab("all");
  };

  if (!canReadKyc) {
    return (
      <div className="bg-white rounded-[24px] p-12 border border-border/50 shadow-sm max-w-lg mx-auto my-12 text-center space-y-4">
        <div className="h-14 w-14 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold font-outfit text-dark">
          Permission Required
        </h2>
        <p className="text-xs font-medium text-slate/60 leading-relaxed">
          You need <span className="font-mono font-bold">kyc:read</span>{" "}
          permission to view KYC verification profiles.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[20px] p-6 md:p-10 border border-border/50 shadow-sm w-full max-w-[1220px] mx-auto flex flex-col gap-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#155D5F]/10 text-[#155D5F] flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold font-outfit text-dark tracking-tight">
              KYC Verification
            </h1>
          </div>
          <p className="text-slate/60 text-xs font-semibold mt-1">
            Review user verification tiers and submitted documents.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => refetch()}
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

      {/* Pending Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => handleQuickTab("tier1_pending")}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
            quickTab === "tier1_pending"
              ? "bg-[#E8F3F3] border-[#155D5F]"
              : "bg-[#F2FFFF] border-[#155D5F]/20 hover:border-[#155D5F]/50"
          }`}
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#155D5F]/80 block">
              KYC 1 Pending
            </span>
            <p className="text-2xl font-bold font-outfit text-[#155D5F] mt-1 tabular-nums">
              {t1PendingCount}
            </p>
          </div>
          <span className="text-[10px] font-bold text-slate/60 bg-white px-2.5 py-1 rounded-full border border-border/30">
            ID + Selfie
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleQuickTab("tier2_pending")}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
            quickTab === "tier2_pending"
              ? "bg-amber-100/70 border-amber-400"
              : "bg-amber-50/60 border-amber-200/70 hover:border-amber-300"
          }`}
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800/80 block">
              KYC 2 Pending
            </span>
            <p className="text-2xl font-bold font-outfit text-amber-900 mt-1 tabular-nums">
              {t2PendingCount}
            </p>
          </div>
          <span className="text-[10px] font-bold text-amber-800 bg-white px-2.5 py-1 rounded-full border border-amber-200">
            BVN + NOK
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleQuickTab("tier3_pending")}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
            quickTab === "tier3_pending"
              ? "bg-purple-100/70 border-purple-400"
              : "bg-purple-50/60 border-purple-200/70 hover:border-purple-300"
          }`}
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-800/80 block">
              KYC 3 Pending
            </span>
            <p className="text-2xl font-bold font-outfit text-purple-900 mt-1 tabular-nums">
              {t3PendingCount}
            </p>
          </div>
          <span className="text-[10px] font-bold text-purple-800 bg-white px-2.5 py-1 rounded-full border border-purple-200">
            Address
          </span>
        </button>
      </div>

      {/* Quick Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-surface/60 p-1.5 rounded-2xl border border-border/30 self-start">
        {(
          [
            { id: "all", label: "All Profiles" },
            { id: "pending", label: "Any Pending" },
            { id: "tier1_pending", label: "Tier 1 Pending" },
            { id: "tier2_pending", label: "Tier 2 Pending" },
            { id: "tier3_pending", label: "Tier 3 Pending" },
            { id: "verified", label: "Verified" },
            { id: "rejected", label: "Rejected" },
          ] as Array<{ id: QuickTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleQuickTab(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              quickTab === tab.id
                ? "bg-white text-[#155D5F] shadow-sm"
                : "text-slate/60 hover:text-dark hover:bg-white/50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-surface/50 border border-border/40 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate/40" />
            <Input
              type="text"
              placeholder="Search name, email, BVN, or ID number..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-10 pr-4 h-10 bg-white border-border/40 rounded-xl text-xs font-medium shadow-none focus-visible:ring-primary/20"
            />
          </div>

          <select
            value={tier1Status}
            onChange={(e) => {
              setTier1Status(e.target.value);
              setQuickTab("all");
              setPage(1);
            }}
            aria-label="Filter by Tier 1 status"
            className="h-10 rounded-xl bg-white border border-border/40 px-3 text-xs font-bold text-dark cursor-pointer"
          >
            <option value="">Tier 1: Any</option>
            {TIER_STATUS_OPTIONS.slice(1).map((o) => (
              <option key={o.value} value={o.value}>
                Tier 1: {o.label}
              </option>
            ))}
          </select>

          <select
            value={tier2Status}
            onChange={(e) => {
              setTier2Status(e.target.value);
              setQuickTab("all");
              setPage(1);
            }}
            aria-label="Filter by Tier 2 status"
            className="h-10 rounded-xl bg-white border border-border/40 px-3 text-xs font-bold text-dark cursor-pointer"
          >
            <option value="">Tier 2: Any</option>
            {TIER_STATUS_OPTIONS.slice(1).map((o) => (
              <option key={o.value} value={o.value}>
                Tier 2: {o.label}
              </option>
            ))}
          </select>

          <select
            value={tier3Status}
            onChange={(e) => {
              setTier3Status(e.target.value);
              setQuickTab("all");
              setPage(1);
            }}
            aria-label="Filter by Tier 3 status"
            className="h-10 rounded-xl bg-white border border-border/40 px-3 text-xs font-bold text-dark cursor-pointer"
          >
            <option value="">Tier 3: Any</option>
            {TIER_STATUS_OPTIONS.slice(1).map((o) => (
              <option key={o.value} value={o.value}>
                Tier 3: {o.label}
              </option>
            ))}
          </select>

          <select
            value={kycLevel}
            onChange={(e) => {
              setKycLevel(e.target.value);
              setQuickTab("all");
              setPage(1);
            }}
            aria-label="Filter by KYC Level"
            className="h-10 rounded-xl bg-white border border-border/40 px-3 text-xs font-bold text-dark cursor-pointer"
          >
            {LEVEL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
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
              setPage(1);
            }}
            aria-label="Filter by period"
            className="h-10 rounded-xl bg-white border border-border/40 px-3 text-xs font-bold text-dark cursor-pointer"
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
              onClick={handleReset}
              className="h-10 px-3 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Reset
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
                  setPage(1);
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
                  setPage(1);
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
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-4">
                  User
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3 text-center">
                  Level
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3">
                  KYC 1 (ID + Selfie)
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3">
                  KYC 2 (BVN + NOK)
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3">
                  KYC 3 (Address)
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-3">
                  Updated
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase text-slate/60 h-11 px-4 text-right">
                  Action
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-16 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#155D5F] mx-auto mb-2" />
                    <p className="text-xs font-semibold text-slate/50">
                      Loading KYC profiles...
                    </p>
                  </TableCell>
                </TableRow>
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-16 text-center">
                    <AlertCircle className="h-7 w-7 text-red-500 mx-auto mb-2" />
                    <p className="text-sm font-bold text-dark">
                      Failed to load KYC profiles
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
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-16 text-center">
                    <Filter className="h-7 w-7 text-slate/25 mx-auto mb-2" />
                    <p className="text-sm font-bold text-dark">
                      No KYC profiles found
                    </p>
                    <p className="text-xs text-slate/50 mt-1">
                      {hasActiveFilters
                        ? "Try clearing or adjusting your filters."
                        : "User KYC submissions will appear here."}
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                items.map((profile) => {
                  const { fullName, email, avatar, userId } =
                    getProfileUser(profile, userMap);
                  const matchedUser = userId ? userMap.get(userId) : undefined;
                  const lvl = Number(
                    profile.kycLevel ??
                      profile.user?.kycLevel ??
                      matchedUser?.kycLevel ??
                      0
                  );
                  const updatedAt = profile.updatedAt || profile.createdAt;

                  return (
                    <TableRow
                      key={profile.id || userId}
                      className="border-border/20 hover:bg-surface/40 transition-colors"
                    >
                      <TableCell className="py-3 px-4">
                        <div
                          onClick={() =>
                            userId &&
                            router.push(`/dashboard/users/${userId}/credentials`)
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

                      <TableCell className="py-3 px-3 text-center whitespace-nowrap">
                        <Badge className="bg-[#155D5F]/10 text-[#155D5F] border border-[#155D5F]/20 shadow-none px-2 py-0.5 rounded-lg text-[10px] font-bold">
                          Level {lvl}
                        </Badge>
                      </TableCell>

                      <TableCell className="py-3 px-3 whitespace-nowrap">
                        <MiniTierBadge status={profile.tier1Status} />
                      </TableCell>

                      <TableCell className="py-3 px-3 whitespace-nowrap">
                        <MiniTierBadge status={profile.tier2Status} />
                      </TableCell>

                      <TableCell className="py-3 px-3 whitespace-nowrap">
                        <MiniTierBadge status={profile.tier3Status} />
                      </TableCell>

                      <TableCell className="py-3 px-3 whitespace-nowrap">
                        <span className="text-[11px] font-medium text-slate/70">
                          {updatedAt
                            ? format(new Date(updatedAt), "dd MMM yyyy")
                            : "—"}
                        </span>
                      </TableCell>

                      <TableCell className="py-3 px-4 text-right whitespace-nowrap">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!userId}
                          onClick={() =>
                            router.push(`/dashboard/users/${userId}/credentials`)
                          }
                          className="h-8 px-3 rounded-lg text-[11px] font-bold border-border/40 text-dark hover:bg-[#E8F3F3] hover:text-[#155D5F] cursor-pointer gap-1.5"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Review
                        </Button>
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
              Page {page} of {totalPages} &bull; {totalCount} profile(s)
            </span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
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
              disabled={page <= 1 || isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 px-3 rounded-lg text-[11px] font-bold gap-1 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isFetching}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 px-3 rounded-lg text-[11px] font-bold gap-1 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
