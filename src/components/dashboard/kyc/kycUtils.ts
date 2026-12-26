import type { KycTierStatus } from "@/lib/redux/features/usersApi";

export interface KycProfileData {
  id?: string;
  userId?: string;
  idType?: string | null;
  idNumber?: string | null;
  idImageUrl?: string | null;
  idImage?: string | null;
  idStatus?: string | null;
  idRejectionReason?: string | null;
  passportUrl?: string | null;
  passportStatus?: string | null;
  passportRejectionReason?: string | null;
  ninStatus?: string | null;
  ninRejectionReason?: string | null;
  faceImageUrl?: string | null;
  selfieUrl?: string | null;
  faceStatus?: string | null;
  faceVerified?: boolean;
  faceRejectionReason?: string | null;
  bvn?: string | null;
  bvnStatus?: string | null;
  bvnRejectionReason?: string | null;
  bvnProviderVerified?: boolean;
  ninProviderVerified?: boolean;
  idProviderVerified?: boolean;
  faceProviderVerified?: boolean;
  dateOfBirth?: string | null;
  nextOfKinName?: string | null;
  nextOfKinRelationship?: string | null;
  nextOfKinPhone?: string | null;
  nextOfKin?: {
    fullName?: string;
    name?: string;
    relationship?: string;
    phone?: string;
  } | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  utilityProvider?: string | null;
  addressDocUrl?: string | null;
  proofOfAddressUrl?: string | null;
  utilityStatus?: string | null;
  utilityRejectionReason?: string | null;
  tier1Status?: KycTierStatus | string | null;
  tier2Status?: KycTierStatus | string | null;
  tier3Status?: KycTierStatus | string | null;
  kycLevel?: number | null;
  kycStatus?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  user?: {
    id?: string;
    firstName?: string | null;
    lastName?: string | null;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    imageUrl?: string | null;
    kycLevel?: number | null;
    kycStatus?: string | null;
    nextOfKinName?: string | null;
    nextOfKinRelationship?: string | null;
    nextOfKinPhone?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    country?: string | null;
    dob?: string | null;
    dateOfBirth?: string | null;
  } | null;
  [key: string]: any;
}

export interface KycStatusSummary {
  currentLevel?: number;
  status?: KycTierStatus | string;
  tier1Status?: KycTierStatus | string;
  tier2Status?: KycTierStatus | string;
  tier3Status?: KycTierStatus | string;
  canDeposit?: boolean;
  canWithdraw?: boolean;
  canInvest?: boolean;
  nextRequirements?: string[];
  [key: string]: any;
}

export function normalizeTierStatus(
  raw?: string | null,
  fallback: KycTierStatus = "NOT_STARTED"
): KycTierStatus {
  const s = String(raw || "")
    .toUpperCase()
    .trim();
  if (s === "VERIFIED" || s === "APPROVED") return "VERIFIED";
  if (s === "REJECTED") return "REJECTED";
  if (s === "PENDING" || s === "IN_REVIEW" || s === "UNDER_REVIEW") {
    return "PENDING";
  }
  if (s === "NOT_STARTED" || s === "UNVERIFIED" || s === "NOT UPLOADED") {
    return "NOT_STARTED";
  }
  return fallback;
}

export function normalizeDocStatus(
  raw?: string | null,
  hasSubmission = false
): "Approved" | "Rejected" | "Pending" | "Not Uploaded" {
  const s = String(raw || "")
    .toUpperCase()
    .trim();
  if (s === "APPROVED" || s === "VERIFIED") return "Approved";
  if (s === "REJECTED") return "Rejected";
  if (!hasSubmission) return "Not Uploaded";
  if (s === "PENDING" || s === "IN_REVIEW" || s === "UNDER_REVIEW") {
    return "Pending";
  }
  return "Pending";
}

export function unwrapKycDetail(res: any): {
  profile: KycProfileData;
  status: KycStatusSummary;
} {
  const root = res?.data?.data ?? res?.data ?? res ?? {};
  const profile: KycProfileData =
    root?.profile && typeof root.profile === "object"
      ? root.profile
      : root?.kycProfile && typeof root.kycProfile === "object"
      ? root.kycProfile
      : typeof root === "object"
      ? root
      : {};

  const statusObj: KycStatusSummary =
    root?.status && typeof root.status === "object" ? root.status : {};

  return { profile, status: statusObj };
}

export function unwrapKycList(res: any): {
  items: KycProfileData[];
  totalCount: number;
  page: number;
  totalPages: number;
} {
  const inner = res?.data?.data ?? res?.data ?? res ?? {};
  const items: KycProfileData[] = Array.isArray(inner?.items)
    ? inner.items
    : Array.isArray(inner?.profiles)
    ? inner.profiles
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

  const page =
    typeof inner?.page === "number"
      ? inner.page
      : typeof inner?.meta?.page === "number"
      ? inner.meta.page
      : 1;

  const totalPages =
    typeof inner?.pageCount === "number"
      ? inner.pageCount
      : typeof inner?.totalPages === "number"
      ? inner.totalPages
      : typeof inner?.meta?.totalPages === "number"
      ? inner.meta.totalPages
      : Math.max(1, Math.ceil(totalCount / Math.max(1, items.length || 20)));

  return { items, totalCount, page, totalPages: Math.max(1, totalPages) };
}

export function resolveBackendIdDocType(typeStr?: string | null): string {
  const lower = String(typeStr || "").toLowerCase();
  if (lower.includes("passport")) return "PASSPORT";
  if (lower.includes("driver") || lower.includes("license")) {
    return "DRIVERS_LICENSE";
  }
  if (lower.includes("voter")) return "VOTERS_CARD";
  if (lower === "id") return "ID";
  return "NIN";
}

export function getTierBadgeConfig(rawStatus?: string | null) {
  const s = normalizeTierStatus(rawStatus);
  switch (s) {
    case "VERIFIED":
      return {
        label: "Verified",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dotClass: "bg-emerald-500",
      };
    case "PENDING":
      return {
        label: "Pending",
        className: "bg-amber-50 text-amber-700 border-amber-200",
        dotClass: "bg-amber-500",
      };
    case "REJECTED":
      return {
        label: "Rejected",
        className: "bg-red-50 text-red-600 border-red-200",
        dotClass: "bg-red-500",
      };
    default:
      return {
        label: "Not Started",
        className: "bg-slate-100 text-slate-600 border-slate-200",
        dotClass: "bg-slate-400",
      };
  }
}

export function getDocBadgeConfig(rawStatus?: string | null, hasDoc = false) {
  const s = normalizeDocStatus(rawStatus, hasDoc);
  switch (s) {
    case "Approved":
      return {
        label: "Approved",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dotClass: "bg-emerald-500",
      };
    case "Rejected":
      return {
        label: "Rejected",
        className: "bg-red-50 text-red-600 border-red-200",
        dotClass: "bg-red-500",
      };
    case "Pending":
      return {
        label: "Pending",
        className: "bg-amber-50 text-amber-700 border-amber-200",
        dotClass: "bg-amber-500",
      };
    default:
      return {
        label: "Not Uploaded",
        className: "bg-slate-100 text-slate-500 border-slate-200",
        dotClass: "bg-slate-400",
      };
  }
}

export function getTierShortLabel(tier: 1 | 2 | 3) {
  switch (tier) {
    case 1:
      return {
        code: "KYC 1",
        title: "Government ID & Selfie",
        unlocks: "Unlocks Deposits",
      };
    case 2:
      return {
        code: "KYC 2",
        title: "BVN & Next of Kin",
        unlocks: "Mandatory for Withdrawals",
      };
    case 3:
      return {
        code: "KYC 3",
        title: "Proof of Address",
        unlocks: "Mandatory for Investments",
      };
  }
}
