"use client";

import { useState, useMemo } from "react";
import { useRouter, useParams } from "next/navigation";
import { useSelector } from "react-redux";
import {
  ChevronLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ZoomIn,
  X,
  CreditCard,
  Building,
  User,
  Calendar,
  MapPin,
  ShieldCheck,
  ShieldAlert,
  Image as ImageIcon,
  Loader2,
  FileText,
  ExternalLink,
  Camera,
  Users,
  Copy,
  Check,
  RotateCw,
  Phone,
  IdCard,
  Home,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useGetUserDetailsQuery,
  useGetUserKycDetailQuery,
  useReviewKycDocumentsMutation,
  useUpdateOverallKycStatusMutation,
} from "@/lib/redux/features/usersApi";
import { useGetMeQuery } from "@/lib/redux/features/authApi";
import { hasPermission } from "@/lib/permissions";
import {
  getDocBadgeConfig,
  getTierBadgeConfig,
  normalizeDocStatus,
  normalizeTierStatus,
  resolveBackendIdDocType,
  unwrapKycDetail,
} from "@/components/dashboard/kyc/kycUtils";

type RejectTarget =
  | "ID"
  | "FACE"
  | "BVN"
  | "UTILITY"
  | "TIER_1"
  | "TIER_2"
  | "TIER_3"
  | null;

const PRESET_REASONS: Record<Exclude<RejectTarget, null>, string[]> = {
  ID: [
    "Document is blurry or illegible",
    "Name on ID does not match account name",
    "Document has expired",
    "ID number does not match the document",
    "Incorrect document type uploaded",
  ],
  FACE: [
    "Selfie is blurry or poorly lit",
    "Selfie does not match ID photo",
    "Face is partially covered",
  ],
  BVN: [
    "BVN could not be verified",
    "Name does not match BVN record",
    "Date of birth does not match BVN record",
    "Next of Kin details are incomplete",
  ],
  UTILITY: [
    "Document is blurry or illegible",
    "Address not clearly visible",
    "Document is older than 3 months",
    "Name or address does not match profile",
  ],
  TIER_1: [
    "ID or selfie is blurry or illegible",
    "Selfie does not match ID photo",
    "Name on ID does not match profile",
    "ID document has expired",
  ],
  TIER_2: [
    "BVN details do not match profile",
    "Date of birth mismatch with BVN",
    "Next of Kin details are incomplete",
  ],
  TIER_3: [
    "Address not clearly visible",
    "Document is older than 3 months",
    "Name or address does not match profile",
  ],
};

function TierStatusBadge({ status }: { status?: string | null }) {
  const cfg = getTierBadgeConfig(status);
  return (
    <Badge
      className={`${cfg.className} border px-2.5 py-0.5 rounded-full gap-1.5 font-bold text-[10px] shadow-none inline-flex items-center whitespace-nowrap`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotClass}`} />
      {cfg.label}
    </Badge>
  );
}

function DocStatusBadge({
  status,
  hasSubmission,
}: {
  status?: string | null;
  hasSubmission: boolean;
}) {
  const cfg = getDocBadgeConfig(status, hasSubmission);
  return (
    <Badge
      className={`${cfg.className} border px-2 py-0.5 rounded-lg gap-1 font-bold text-[10px] shadow-none inline-flex items-center whitespace-nowrap`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotClass}`} />
      {cfg.label}
    </Badge>
  );
}

function safeFormatDate(raw?: string | null): string {
  if (!raw) return "Not provided yet";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "Not provided yet";
  return format(d, "MMM dd, yyyy");
}

function isWebUrl(url?: string | null): boolean {
  return Boolean(
    url && (url.startsWith("http://") || url.startsWith("https://")),
  );
}

function isPdfUrl(url?: string | null): boolean {
  return Boolean(url && url.toLowerCase().includes(".pdf"));
}

export default function CredentialsVerificationPage() {
  const router = useRouter();
  const routeParams = useParams();
  const resolvedId = (routeParams?.id as string) || "";

  const { data: meData } = useGetMeQuery(undefined);
  const authUser = useSelector((state: any) => state.auth?.user);
  const currentAdmin = meData?.data || authUser;

  const canReadKyc =
    hasPermission("kyc:read", currentAdmin) ||
    hasPermission("users:view", currentAdmin);
  const canEditKyc =
    hasPermission("kyc:edit", currentAdmin) ||
    hasPermission("users:edit", currentAdmin);

  const {
    data: userDataResponse,
    isLoading: isUserLoading,
    refetch: refetchUser,
  } = useGetUserDetailsQuery(resolvedId, {
    skip: !resolvedId || !canReadKyc,
    refetchOnMountOrArgChange: true,
  });

  const {
    data: kycDetailResponse,
    isLoading: isKycLoading,
    isFetching: isKycFetching,
    refetch: refetchKyc,
  } = useGetUserKycDetailQuery(resolvedId, {
    skip: !resolvedId || !canReadKyc,
    refetchOnMountOrArgChange: true,
  });

  const [reviewKycDocuments, { isLoading: isReviewingDocs }] =
    useReviewKycDocumentsMutation();
  const [updateOverallKycStatus, { isLoading: isUpdatingTier }] =
    useUpdateOverallKycStatusMutation();

  const [activeLightboxImage, setActiveLightboxImage] = useState<string | null>(
    null,
  );
  const [rejectTarget, setRejectTarget] = useState<RejectTarget>(null);
  const [rejectionInput, setRejectionInput] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const user =
    userDataResponse?.data?.data ||
    userDataResponse?.data ||
    userDataResponse ||
    {};

  const { profile, status: kycStatusObj } = useMemo(
    () => unwrapKycDetail(kycDetailResponse),
    [kycDetailResponse],
  );

  const resolvedIdType = profile.idType || user?.idType || "Government ID";
  const idNumber = profile.idNumber || user?.nin || "";
  const idImageUrl =
    profile.idImageUrl ||
    profile.idImage ||
    profile.passportUrl ||
    user?.idImageUrl ||
    null;
  const faceImageUrl =
    profile.faceImageUrl ||
    profile.selfieUrl ||
    user?.faceImageUrl ||
    user?.selfieUrl ||
    null;
  const addressDocUrl =
    profile.addressDocUrl ||
    profile.proofOfAddressUrl ||
    user?.addressDocUrl ||
    null;

  const bvn = profile.bvn || user?.bvn || "";
  const dateOfBirth =
    profile.dateOfBirth || profile.user?.dateOfBirth || user?.dob || null;
  const nextOfKinName =
    profile.nextOfKinName ||
    profile.nextOfKin?.fullName ||
    profile.nextOfKin?.name ||
    profile.user?.nextOfKinName ||
    user?.nextOfKinName ||
    "";
  const nextOfKinRel =
    profile.nextOfKinRelationship ||
    profile.nextOfKin?.relationship ||
    profile.user?.nextOfKinRelationship ||
    user?.nextOfKinRelationship ||
    "";
  const nextOfKinPhone =
    profile.nextOfKinPhone ||
    profile.nextOfKin?.phone ||
    profile.user?.nextOfKinPhone ||
    user?.nextOfKinPhone ||
    "";

  const address =
    profile.address || profile.user?.address || user?.address || "";
  const city = profile.city || profile.user?.city || user?.city || "";
  const stateVal = profile.state || profile.user?.state || user?.state || "";
  const country =
    profile.country || profile.user?.country || user?.country || "";
  const utilityProvider = profile.utilityProvider || "Utility Bill";

  const tier1Status = normalizeTierStatus(
    kycStatusObj.tier1Status ?? profile.tier1Status,
  );
  const tier2Status = normalizeTierStatus(
    kycStatusObj.tier2Status ?? profile.tier2Status,
  );
  const tier3Status = normalizeTierStatus(
    kycStatusObj.tier3Status ?? profile.tier3Status,
  );

  const currentLevel =
    kycStatusObj.currentLevel ?? profile.kycLevel ?? user?.kycLevel ?? 0;

  const overallStatus = normalizeTierStatus(
    kycStatusObj.status ?? profile.kycStatus ?? user?.kycStatus,
  );

  const hasIdSubmission = Boolean(idImageUrl || idNumber);
  const hasFaceSubmission = Boolean(faceImageUrl || profile.faceVerified);
  const hasBvnSubmission = Boolean(bvn);
  const hasUtilitySubmission = Boolean(addressDocUrl);

  const idDocStatus = normalizeDocStatus(
    profile.idStatus ?? profile.passportStatus ?? profile.ninStatus,
    hasIdSubmission,
  );
  const faceDocStatus = normalizeDocStatus(
    profile.faceStatus ?? (profile.faceVerified ? "Approved" : undefined),
    hasFaceSubmission,
  );
  const bvnDocStatus = normalizeDocStatus(
    profile.bvnStatus ??
      (profile.bvnProviderVerified
        ? "Approved"
        : tier2Status === "VERIFIED"
          ? "Approved"
          : tier2Status === "REJECTED"
            ? "Rejected"
            : undefined),
    hasBvnSubmission,
  );
  const utilityDocStatus = normalizeDocStatus(
    profile.utilityStatus,
    hasUtilitySubmission,
  );

  const idRejectionReason =
    profile.idRejectionReason ||
    profile.passportRejectionReason ||
    profile.ninRejectionReason ||
    "";
  const faceRejectionReason = profile.faceRejectionReason || "";
  const bvnRejectionReason = profile.bvnRejectionReason || "";
  const utilityRejectionReason = profile.utilityRejectionReason || "";

  const isBusy = isReviewingDocs || isUpdatingTier || busyAction !== null;

  const refreshAll = async () => {
    await Promise.all([refetchKyc(), refetchUser()]);
  };

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success("Copied");
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleDocumentReview = async (
    target: "ID" | "FACE" | "BVN" | "UTILITY",
    nextStatus: "Approved" | "Rejected",
    reason?: string,
  ) => {
    if (!canEditKyc || isBusy) return;
    setBusyAction(`doc:${target}:${nextStatus}`);

    try {
      const apiType =
        target === "ID" ? resolveBackendIdDocType(resolvedIdType) : target;
      const label =
        target === "ID"
          ? resolvedIdType
          : target === "FACE"
            ? "Selfie"
            : target === "BVN"
              ? "BVN"
              : "Proof of Address";

      const trimmedReason = reason?.trim();
      await reviewKycDocuments({
        id: resolvedId,
        documents: [
          {
            type: apiType,
            status: nextStatus,
            ...(trimmedReason ? { reason: trimmedReason } : {}),
          },
        ],
      }).unwrap();

      toast.success(`${label} ${nextStatus.toLowerCase()}`);
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.data?.message || `Failed to update ${target}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleTierAction = async (
    tier: 1 | 2 | 3,
    nextStatus: "VERIFIED" | "REJECTED",
    reason?: string,
  ) => {
    if (!canEditKyc || isBusy) return;
    setBusyAction(`tier:${tier}:${nextStatus}`);

    try {
      const trimmedReason = reason?.trim();
      await updateOverallKycStatus({
        id: resolvedId,
        tier,
        status: nextStatus,
        ...(trimmedReason ? { reason: trimmedReason } : {}),
      }).unwrap();

      toast.success(
        nextStatus === "VERIFIED"
          ? `KYC ${tier} verified`
          : `KYC ${tier} rejected`,
      );
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.data?.message || `Failed to update KYC ${tier}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const trimmed = rejectionInput.trim();
    if (!trimmed) {
      toast.error("Enter a rejection reason");
      return;
    }

    const target = rejectTarget;
    setRejectTarget(null);
    setRejectionInput("");

    if (target === "TIER_1") {
      await handleTierAction(1, "REJECTED", trimmed);
    } else if (target === "TIER_2") {
      await handleTierAction(2, "REJECTED", trimmed);
    } else if (target === "TIER_3") {
      await handleTierAction(3, "REJECTED", trimmed);
    } else {
      await handleDocumentReview(target, "Rejected", trimmed);
    }
  };

  if (!canReadKyc) {
    return (
      <div className="bg-white rounded-[24px] p-12 border border-border/50 shadow-sm max-w-lg mx-auto my-12 text-center space-y-4">
        <div className="h-14 w-14 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold font-outfit text-dark">
          Access Restricted
        </h2>
        <p className="text-xs font-medium text-slate/60">
          You don&apos;t have permission to view KYC credentials.
        </p>
      </div>
    );
  }

  if (isUserLoading && isKycLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="mt-3 text-sm font-medium text-slate/50">Loading KYC...</p>
      </div>
    );
  }

  const displayName =
    `${user?.firstName || profile.user?.firstName || ""} ${
      user?.lastName || profile.user?.lastName || ""
    }`.trim() ||
    user?.name ||
    profile.user?.name ||
    "User";
  const displayEmail = user?.email || profile.user?.email || "—";
  const displayAvatar = user?.imageUrl || profile.user?.imageUrl || "";

  const renderMediaBox = (
    url: string | null,
    label: string,
    emptyText: string,
    fallbackIcon: "camera" | "image" = "image",
  ) => {
    if (isWebUrl(url) && url) {
      if (isPdfUrl(url)) {
        return (
          <div className="h-[165px] rounded-xl border border-border/40 bg-slate-50 flex flex-col items-center justify-center p-3 text-center gap-2">
            <FileText className="h-7 w-7 text-primary" />
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open PDF
            </a>
          </div>
        );
      }
      return (
        <div
          className="relative group h-[165px] rounded-xl border border-border/40 overflow-hidden bg-slate-50 flex items-center justify-center cursor-pointer"
          onClick={() => setActiveLightboxImage(url)}
        >
          <img
            src={url}
            alt={label}
            className="w-full h-full object-contain p-1.5"
          />
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <div className="bg-white p-2 rounded-full shadow-md">
              <ZoomIn className="h-4 w-4 text-dark" />
            </div>
          </div>
        </div>
      );
    }

    if (url) {
      return (
        <div className="h-[165px] rounded-xl border border-amber-200 bg-amber-50/50 flex flex-col items-center justify-center p-3 text-center gap-1">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          <p className="text-[10px] font-bold text-dark">Invalid File URL</p>
          <span className="text-[9px] font-mono text-slate/50 truncate max-w-[180px]">
            {url}
          </span>
        </div>
      );
    }

    return (
      <div className="h-[165px] rounded-xl border border-dashed border-border/60 bg-surface/30 flex flex-col items-center justify-center p-3 text-center gap-1.5">
        {fallbackIcon === "camera" ? (
          <Camera className="h-5 w-5 text-slate/30" />
        ) : (
          <ImageIcon className="h-5 w-5 text-slate/30" />
        )}
        <p className="text-[11px] font-medium text-slate/50">{emptyText}</p>
      </div>
    );
  };

  const canApproveTier1 = hasIdSubmission && hasFaceSubmission;
  const canApproveTier2 = hasBvnSubmission;
  const canApproveTier3 = hasUtilitySubmission;

  return (
    <div className="bg-white rounded-[20px] p-6 md:p-8 border border-border/50 shadow-sm w-full max-w-[1260px] mx-auto flex flex-col space-y-6 animate-in fade-in duration-300">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.push(`/dashboard/users/${resolvedId}`)}
          className="flex items-center gap-1.5 text-slate/60 hover:text-primary transition-colors font-medium text-sm cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Profile
        </button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={refreshAll}
          disabled={isKycFetching}
          className="h-9 px-3.5 rounded-xl border-border/50 text-xs font-bold text-slate hover:bg-surface gap-1.5 cursor-pointer"
        >
          <RotateCw
            className={`h-3.5 w-3.5 text-[#155D5F] ${
              isKycFetching ? "animate-spin" : ""
            }`}
          />
          Refresh
        </Button>
      </div>

      {/* User Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface/30 border border-border/40 rounded-2xl p-5">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar className="h-14 w-14 border-2 border-white shadow-sm shrink-0">
            <AvatarImage src={displayAvatar} />
            <AvatarFallback className="bg-primary/5 text-primary text-lg font-bold uppercase">
              {displayName.charAt(0) || "U"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-bold font-outfit text-dark leading-none">
                {displayName}
              </h1>
              <Badge className="bg-[#155D5F]/10 text-[#155D5F] border border-[#155D5F]/20 shadow-none px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                Level {currentLevel}
              </Badge>
              <TierStatusBadge status={overallStatus} />
            </div>
            <p className="text-slate/60 text-xs font-medium truncate">
              {displayEmail} • {resolvedId}
            </p>
          </div>
        </div>

        {!canEditKyc && (
          <Badge className="bg-amber-50 text-amber-700 border border-amber-200 shadow-none px-3 py-1 rounded-full text-[11px] font-bold self-start sm:self-auto">
            Read-only
          </Badge>
        )}
      </div>

      {/* 3 Independent Tier Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        {/* ─── KYC 1: ID & Selfie ─── */}
        <div className="border border-border/50 rounded-2xl overflow-hidden bg-white flex flex-col min-w-0 shadow-sm">
          <div className="px-5 py-4 border-b border-border/30 bg-surface/30 flex items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <IdCard className="h-4.5 w-4.5 text-[#155D5F] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm text-dark font-outfit leading-tight">
                  KYC 1: ID &amp; Selfie
                </h3>
                <p className="text-[11px] font-medium text-slate/50 mt-0.5">
                  Unlocks deposits
                </p>
              </div>
            </div>
            <TierStatusBadge status={tier1Status} />
          </div>

          <div className="p-4 space-y-4">
            {/* Government ID */}
            <div className="space-y-2.5 p-3.5 rounded-xl bg-surface/30 border border-border/30">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-dark flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 text-slate/60" />
                  {resolvedIdType}
                </span>
                <DocStatusBadge
                  status={idDocStatus}
                  hasSubmission={hasIdSubmission}
                />
              </div>

              <div className="flex items-center justify-between px-3 py-2 bg-white rounded-lg border border-border/30">
                <div className="min-w-0">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate/50 block">
                    ID Number
                  </span>
                  <span
                    className={`text-xs truncate block ${
                      idNumber
                        ? "font-mono font-bold text-dark"
                        : "font-medium text-slate/40"
                    }`}
                  >
                    {idNumber || "Not provided yet"}
                  </span>
                </div>
                {idNumber && (
                  <button
                    type="button"
                    onClick={() => handleCopy(idNumber, "idNumber")}
                    className="text-slate/40 hover:text-[#155D5F] cursor-pointer ml-2"
                    title="Copy ID number"
                  >
                    {copiedKey === "idNumber" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>

              {renderMediaBox(
                idImageUrl,
                resolvedIdType,
                "No ID uploaded",
                "image",
              )}

              {idDocStatus === "Rejected" && idRejectionReason && (
                <p className="text-[11px] text-red-700 bg-red-50 border border-red-100 rounded-lg p-2">
                  {idRejectionReason}
                </p>
              )}

              {canEditKyc && hasIdSubmission && (
                <div className="flex items-center gap-2 pt-0.5">
                  {idDocStatus !== "Rejected" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectionInput("");
                        setRejectTarget("ID");
                      }}
                      className="flex-1 h-8 rounded-lg border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-bold cursor-pointer"
                    >
                      {idDocStatus === "Approved" ? "Revoke" : "Reject"}
                    </Button>
                  )}
                  {idDocStatus !== "Approved" && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleDocumentReview("ID", "Approved")}
                      className="flex-1 h-8 rounded-lg bg-[#155D5F] hover:bg-[#155D5F]/90 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {busyAction === "doc:ID:Approved" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        "Approve"
                      )}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Live Selfie */}
            <div className="space-y-2.5 p-3.5 rounded-xl bg-surface/30 border border-border/30">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-dark flex items-center gap-1.5">
                  <Camera className="h-3.5 w-3.5 text-slate/60" />
                  Selfie
                </span>
                <DocStatusBadge
                  status={faceDocStatus}
                  hasSubmission={hasFaceSubmission}
                />
              </div>

              {renderMediaBox(
                faceImageUrl,
                "Selfie",
                "No selfie uploaded",
                "camera",
              )}

              {faceDocStatus === "Rejected" && faceRejectionReason && (
                <p className="text-[11px] text-red-700 bg-red-50 border border-red-100 rounded-lg p-2">
                  {faceRejectionReason}
                </p>
              )}

              {canEditKyc && hasFaceSubmission && (
                <div className="flex items-center gap-2 pt-0.5">
                  {faceDocStatus !== "Rejected" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectionInput("");
                        setRejectTarget("FACE");
                      }}
                      className="flex-1 h-8 rounded-lg border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-bold cursor-pointer"
                    >
                      {faceDocStatus === "Approved" ? "Revoke" : "Reject"}
                    </Button>
                  )}
                  {faceDocStatus !== "Approved" && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleDocumentReview("FACE", "Approved")}
                      className="flex-1 h-8 rounded-lg bg-[#155D5F] hover:bg-[#155D5F]/90 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {busyAction === "doc:FACE:Approved" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        "Approve"
                      )}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {canEditKyc && (
            <div className="px-4 py-3.5 border-t border-border/30 bg-surface/20 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={
                  isBusy || (!canApproveTier1 && tier1Status === "NOT_STARTED")
                }
                onClick={() => {
                  setRejectionInput("");
                  setRejectTarget("TIER_1");
                }}
                className="flex-1 h-9 rounded-xl border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold cursor-pointer"
              >
                Reject KYC 1
              </Button>
              <Button
                type="button"
                disabled={
                  isBusy || !canApproveTier1 || tier1Status === "VERIFIED"
                }
                onClick={() => handleTierAction(1, "VERIFIED")}
                className="flex-1 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {busyAction === "tier:1:VERIFIED" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : tier1Status === "VERIFIED" ? (
                  "Verified"
                ) : (
                  "Approve KYC 1"
                )}
              </Button>
            </div>
          )}
        </div>

        {/* ─── KYC 2: BVN & Next of Kin ─── */}
        <div className="border border-border/50 rounded-2xl overflow-hidden bg-white flex flex-col min-w-0 shadow-sm">
          <div className="px-5 py-4 border-b border-border/30 bg-surface/30 flex items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4.5 w-4.5 text-[#155D5F] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm text-dark font-outfit leading-tight">
                  KYC 2: BVN &amp; Next of Kin
                </h3>
                <p className="text-[11px] font-medium text-slate/50 mt-0.5">
                  Unlocks withdrawals
                </p>
              </div>
            </div>
            <TierStatusBadge status={tier2Status} />
          </div>

          <div className="p-4 space-y-4">
            {/* BVN */}
            <div className="space-y-2.5 p-3.5 rounded-xl bg-surface/30 border border-border/30">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-dark">BVN</span>
                <DocStatusBadge
                  status={bvnDocStatus}
                  hasSubmission={hasBvnSubmission}
                />
              </div>

              <div className="flex items-center justify-between px-3 py-2.5 bg-white rounded-lg border border-border/30">
                <div className="min-w-0">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate/50 block">
                    BVN Number
                  </span>
                  <span
                    className={`block mt-0.5 ${
                      bvn
                        ? "text-sm font-mono font-bold text-[#155D5F] tracking-wider"
                        : "text-xs font-medium text-slate/40"
                    }`}
                  >
                    {bvn || "Not provided yet"}
                  </span>
                </div>
                {bvn && (
                  <button
                    type="button"
                    onClick={() => handleCopy(bvn, "bvn")}
                    className="text-slate/40 hover:text-[#155D5F] cursor-pointer ml-2"
                    title="Copy BVN"
                  >
                    {copiedKey === "bvn" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 bg-white border border-border/30 rounded-lg">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate/50 flex items-center gap-1">
                    <User className="h-2.5 w-2.5" /> Name
                  </span>
                  <p className="text-xs font-bold text-dark truncate mt-0.5">
                    {displayName}
                  </p>
                </div>
                <div className="p-2.5 bg-white border border-border/30 rounded-lg">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate/50 flex items-center gap-1">
                    <Calendar className="h-2.5 w-2.5" /> DOB
                  </span>
                  <p
                    className={`text-xs truncate mt-0.5 ${
                      dateOfBirth
                        ? "font-bold text-dark"
                        : "font-medium text-slate/40"
                    }`}
                  >
                    {safeFormatDate(dateOfBirth)}
                  </p>
                </div>
              </div>

              {bvnDocStatus === "Rejected" && bvnRejectionReason && (
                <p className="text-[11px] text-red-700 bg-red-50 border border-red-100 rounded-lg p-2">
                  {bvnRejectionReason}
                </p>
              )}

              {canEditKyc && hasBvnSubmission && (
                <div className="flex items-center gap-2 pt-0.5">
                  {bvnDocStatus !== "Rejected" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectionInput("");
                        setRejectTarget("BVN");
                      }}
                      className="flex-1 h-8 rounded-lg border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-bold cursor-pointer"
                    >
                      {bvnDocStatus === "Approved" ? "Revoke" : "Reject"}
                    </Button>
                  )}
                  {bvnDocStatus !== "Approved" && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleDocumentReview("BVN", "Approved")}
                      className="flex-1 h-8 rounded-lg bg-[#155D5F] hover:bg-[#155D5F]/90 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {busyAction === "doc:BVN:Approved" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        "Approve"
                      )}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Next of Kin */}
            <div className="space-y-2.5 p-3.5 rounded-xl bg-surface/30 border border-border/30">
              <span className="text-xs font-bold text-dark flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-slate/60" />
                Next of Kin
              </span>

              {nextOfKinName || nextOfKinPhone || nextOfKinRel ? (
                <div className="space-y-2">
                  <div className="p-2.5 bg-white border border-border/30 rounded-lg">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate/50 block">
                      Full Name
                    </span>
                    <p
                      className={`text-xs mt-0.5 ${
                        nextOfKinName
                          ? "font-bold text-dark"
                          : "font-medium text-slate/40"
                      }`}
                    >
                      {nextOfKinName || "Not provided yet"}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 bg-white border border-border/30 rounded-lg">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate/50 block">
                        Relationship
                      </span>
                      <p
                        className={`text-xs mt-0.5 ${
                          nextOfKinRel
                            ? "font-bold text-dark"
                            : "font-medium text-slate/40"
                        }`}
                      >
                        {nextOfKinRel || "Not provided yet"}
                      </p>
                    </div>
                    <div className="p-2.5 bg-white border border-border/30 rounded-lg">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate/50 flex items-center gap-1">
                        <Phone className="h-2.5 w-2.5" /> Phone
                      </span>
                      <p
                        className={`text-xs mt-0.5 truncate ${
                          nextOfKinPhone
                            ? "font-bold font-mono text-dark"
                            : "font-medium text-slate/40"
                        }`}
                      >
                        {nextOfKinPhone || "Not provided yet"}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-5 rounded-xl border border-dashed border-border/60 bg-white/60 text-center">
                  <p className="text-[11px] font-medium text-slate/40">
                    Not provided yet
                  </p>
                </div>
              )}
            </div>
          </div>

          {canEditKyc && (
            <div className="px-4 py-3.5 border-t border-border/30 bg-surface/20 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={
                  isBusy || (!canApproveTier2 && tier2Status === "NOT_STARTED")
                }
                onClick={() => {
                  setRejectionInput("");
                  setRejectTarget("TIER_2");
                }}
                className="flex-1 h-9 rounded-xl border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold cursor-pointer"
              >
                Reject KYC 2
              </Button>
              <Button
                type="button"
                disabled={
                  isBusy || !canApproveTier2 || tier2Status === "VERIFIED"
                }
                onClick={() => handleTierAction(2, "VERIFIED")}
                className="flex-1 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {busyAction === "tier:2:VERIFIED" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : tier2Status === "VERIFIED" ? (
                  "Verified"
                ) : (
                  "Approve KYC 2"
                )}
              </Button>
            </div>
          )}
        </div>

        {/* ─── KYC 3: Proof of Address ─── */}
        <div className="border border-border/50 rounded-2xl overflow-hidden bg-white flex flex-col min-w-0 shadow-sm">
          <div className="px-5 py-4 border-b border-border/30 bg-surface/30 flex items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Home className="h-4.5 w-4.5 text-[#155D5F] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm text-dark font-outfit leading-tight">
                  KYC 3: Proof of Address
                </h3>
                <p className="text-[11px] font-medium text-slate/50 mt-0.5">
                  Unlocks investments
                </p>
              </div>
            </div>
            <TierStatusBadge status={tier3Status} />
          </div>

          <div className="p-4 space-y-4">
            <div className="space-y-2.5 p-3.5 rounded-xl bg-surface/30 border border-border/30">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-dark flex items-center gap-1.5">
                  <Building className="h-3.5 w-3.5 text-slate/60" />
                  {utilityProvider}
                </span>
                <DocStatusBadge
                  status={utilityDocStatus}
                  hasSubmission={hasUtilitySubmission}
                />
              </div>

              <div className="p-2.5 bg-white border border-border/30 rounded-lg space-y-0.5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate/50 flex items-center gap-1">
                  <MapPin className="h-2.5 w-2.5" /> Address
                </span>
                <p
                  className={`text-xs ${
                    address
                      ? "font-bold text-dark"
                      : "font-medium text-slate/40"
                  }`}
                >
                  {address || "Not provided yet"}
                </p>
                {(city || stateVal || country) && (
                  <p className="text-[11px] font-medium text-slate/60">
                    {[city, stateVal, country].filter(Boolean).join(", ")}
                  </p>
                )}
              </div>

              {renderMediaBox(
                addressDocUrl,
                "Proof of Address",
                "No document uploaded",
                "image",
              )}

              {utilityDocStatus === "Rejected" && utilityRejectionReason && (
                <p className="text-[11px] text-red-700 bg-red-50 border border-red-100 rounded-lg p-2">
                  {utilityRejectionReason}
                </p>
              )}

              {canEditKyc && hasUtilitySubmission && (
                <div className="flex items-center gap-2 pt-0.5">
                  {utilityDocStatus !== "Rejected" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectionInput("");
                        setRejectTarget("UTILITY");
                      }}
                      className="flex-1 h-8 rounded-lg border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-bold cursor-pointer"
                    >
                      {utilityDocStatus === "Approved" ? "Revoke" : "Reject"}
                    </Button>
                  )}
                  {utilityDocStatus !== "Approved" && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() =>
                        handleDocumentReview("UTILITY", "Approved")
                      }
                      className="flex-1 h-8 rounded-lg bg-[#155D5F] hover:bg-[#155D5F]/90 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {busyAction === "doc:UTILITY:Approved" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        "Approve"
                      )}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {canEditKyc && (
            <div className="px-4 py-3.5 border-t border-border/30 bg-surface/20 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={
                  isBusy || (!canApproveTier3 && tier3Status === "NOT_STARTED")
                }
                onClick={() => {
                  setRejectionInput("");
                  setRejectTarget("TIER_3");
                }}
                className="flex-1 h-9 rounded-xl border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold cursor-pointer"
              >
                Reject KYC 3
              </Button>
              <Button
                type="button"
                disabled={
                  isBusy || !canApproveTier3 || tier3Status === "VERIFIED"
                }
                onClick={() => handleTierAction(3, "VERIFIED")}
                className="flex-1 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {busyAction === "tier:3:VERIFIED" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : tier3Status === "VERIFIED" ? (
                  "Verified"
                ) : (
                  "Approve KYC 3"
                )}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Modal */}
      {activeLightboxImage && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setActiveLightboxImage(null)}
        >
          <div
            className="relative w-full max-w-[800px] max-h-[90vh] bg-white rounded-3xl p-6 shadow-2xl flex flex-col gap-4 overflow-hidden z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-border/30">
              <h3 className="font-bold font-outfit text-dark text-base">
                Document Preview
              </h3>
              <button
                type="button"
                onClick={() => setActiveLightboxImage(null)}
                className="h-8 w-8 rounded-full bg-surface hover:bg-slate-100 flex items-center justify-center text-slate cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto flex items-center justify-center p-4 bg-slate-900/5 rounded-2xl min-h-[350px]">
              {isPdfUrl(activeLightboxImage) ? (
                <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
                  <FileText className="h-16 w-16 text-primary" />
                  <a
                    href={activeLightboxImage}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white font-bold text-xs shadow hover:bg-primary/90 cursor-pointer"
                  >
                    <ExternalLink className="h-4 w-4" /> Open PDF
                  </a>
                </div>
              ) : (
                <img
                  src={activeLightboxImage}
                  alt="Document Preview"
                  className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-md"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rejection Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => !isBusy && setRejectTarget(null)}
        >
          <div
            className="relative bg-white rounded-[24px] w-full max-w-[440px] p-6 shadow-2xl border border-border/50 space-y-5 z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-red-50 flex items-center justify-center">
                  <XCircle className="h-5 w-5 text-red-500" />
                </div>
                <h3 className="text-base font-bold font-outfit text-dark">
                  Rejection Reason
                </h3>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setRejectTarget(null)}
                className="h-8 w-8 rounded-full flex items-center justify-center bg-surface hover:bg-surface/80 cursor-pointer"
              >
                <X className="h-4 w-4 text-slate/60" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex flex-col gap-2 max-h-[190px] overflow-y-auto pr-1">
                {PRESET_REASONS[rejectTarget].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setRejectionInput(reason)}
                    className={`p-2.5 rounded-xl border text-xs font-semibold text-left transition-all cursor-pointer ${
                      rejectionInput === reason
                        ? "bg-red-50/60 border-red-200 text-red-700 font-bold"
                        : "bg-surface/30 border-border/30 text-slate hover:border-slate/40"
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>

              <textarea
                className="w-full min-h-[76px] p-3 bg-surface/50 border border-border/30 rounded-xl font-medium text-xs focus:ring-1 focus:ring-red-200 outline-none resize-none"
                placeholder="Write a reason..."
                value={rejectionInput}
                onChange={(e) => setRejectionInput(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => setRejectTarget(null)}
                className="flex-1 h-10 rounded-xl font-bold text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirmReject}
                disabled={isBusy || !rejectionInput.trim()}
                className="flex-1 h-10 rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold text-xs cursor-pointer"
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin mx-auto text-white" />
                ) : (
                  "Confirm Reject"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
