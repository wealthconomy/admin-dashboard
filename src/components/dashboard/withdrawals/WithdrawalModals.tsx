"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  User as UserIcon,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AdminWithdrawalItem,
  useGetAdminWithdrawalByIdQuery,
  useMarkWithdrawalPaidMutation,
  useRejectWithdrawalMutation,
} from "@/lib/redux/features/paymentsApi";
import { formatKoboToNaira } from "@/lib/utils";

export function getWithdrawalUserInfo(w: AdminWithdrawalItem) {
  const u = w.user;
  const fullName =
    `${u?.firstName || ""} ${u?.lastName || ""}`.trim() ||
    u?.name ||
    "Unknown User";
  const email = u?.email || "—";
  const phone = u?.phone || u?.phoneNumber || "—";
  const avatar = u?.imageUrl || u?.avatarUrl || u?.avatar || "";
  const userId = w.userId || u?.id || "";
  return { fullName, email, phone, avatar, userId };
}

export function getWithdrawalBankInfo(w: AdminWithdrawalItem) {
  const pa = w.payoutAccount || w.metadata?.payoutAccount || {};
  const bankName =
    pa.bankName || w.bankName || w.metadata?.bankName || "—";
  const accountNumber =
    pa.accountNumber || w.accountNumber || w.metadata?.accountNumber || "";
  const accountName =
    pa.accountName || w.accountName || w.metadata?.accountName || "—";
  return { bankName, accountNumber, accountName };
}

export function isActionableWithdrawalStatus(status?: string): boolean {
  const s = String(status || "").toUpperCase();
  return s === "PENDING" || s === "PROCESSING";
}

export function WithdrawalProviderBadge({ provider }: { provider?: string }) {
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

export function WithdrawalStatusBadge({ status }: { status?: string }) {
  const s = String(status || "").toUpperCase();
  const map: Record<string, { cls: string; dot: string; label: string; pulse?: boolean }> = {
    PENDING: {
      cls: "bg-amber-50 text-amber-700 border-amber-200",
      dot: "bg-amber-500",
      label: "Pending",
      pulse: true,
    },
    PROCESSING: {
      cls: "bg-blue-50 text-blue-700 border-blue-200",
      dot: "bg-blue-500",
      label: "Processing",
      pulse: true,
    },
    PAID: {
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dot: "bg-emerald-500",
      label: "Paid",
    },
    REJECTED: {
      cls: "bg-rose-50 text-rose-700 border-rose-200",
      dot: "bg-rose-500",
      label: "Rejected",
    },
    FAILED: {
      cls: "bg-red-50 text-red-700 border-red-200",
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
      <span
        className={`w-1.5 h-1.5 rounded-full ${style.dot} ${
          style.pulse ? "animate-pulse" : ""
        }`}
      />
      {style.label}
    </Badge>
  );
}

/* ─── Withdrawal Detail Modal ─────────────────────────────────────────────── */

interface WithdrawalDetailModalProps {
  withdrawalId: string | null;
  fallbackItem?: AdminWithdrawalItem | null;
  canEdit: boolean;
  onClose: () => void;
  onRequestMarkPaid: (item: AdminWithdrawalItem) => void;
  onRequestReject: (item: AdminWithdrawalItem) => void;
}

export function WithdrawalDetailModal({
  withdrawalId,
  fallbackItem,
  canEdit,
  onClose,
  onRequestMarkPaid,
  onRequestReject,
}: WithdrawalDetailModalProps) {
  const router = useRouter();
  const [copiedAcct, setCopiedAcct] = useState(false);

  const { data: detailResponse, isFetching } = useGetAdminWithdrawalByIdQuery(
    withdrawalId || "",
    {
      skip: !withdrawalId,
      refetchOnMountOrArgChange: true,
    }
  );

  if (!withdrawalId) return null;

  const item: AdminWithdrawalItem | null =
    detailResponse?.data?.data ||
    detailResponse?.data ||
    (detailResponse?.id ? detailResponse : null) ||
    fallbackItem ||
    null;

  if (!item) {
    return (
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-[24px] p-10 flex flex-col items-center gap-3 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <Loader2 className="h-6 w-6 animate-spin text-[#155D5F]" />
          <p className="text-xs font-semibold text-slate/60">
            Loading withdrawal details...
          </p>
        </div>
      </div>
    );
  }

  const user = getWithdrawalUserInfo(item);
  const bank = getWithdrawalBankInfo(item);
  const amountRaw = item.amountKobo ?? item.amount ?? 0;
  const feeRaw = item.feeKobo ?? item.fee;
  const netRaw = item.netAmountKobo ?? item.netAmount;
  const actionable = canEdit && isActionableWithdrawalStatus(item.status);
  const rejectionReason = item.reason || item.rejectionReason || item.metadata?.reason;
  const adminNote = item.adminNote || item.note || item.metadata?.adminNote;
  const sourceLabel = item.portfolio
    ? `Portfolio: ${item.portfolio.name || item.portfolio.title || item.portfolio.type || item.portfolioId}`
    : item.portfolioId
    ? `Portfolio (${item.portfolioId})`
    : "Primary Wallet";

  const copyAccountNumber = async () => {
    if (!bank.accountNumber) return;
    try {
      await navigator.clipboard.writeText(bank.accountNumber);
      setCopiedAcct(true);
      toast.success("Account number copied!");
      setTimeout(() => setCopiedAcct(false), 1800);
    } catch {
      toast.error("Failed to copy account number");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[24px] w-full max-w-xl shadow-2xl border border-border/50 overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border/40 flex items-center justify-between bg-surface/30 shrink-0">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold font-outfit text-dark">
              Withdrawal Request Details
            </h3>
            <WithdrawalProviderBadge provider={item.provider} />
            {isFetching && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-slate/40" />
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full flex items-center justify-center text-slate/50 hover:text-dark hover:bg-surface cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs">
          {/* Amount & Status Banner */}
          <div className="p-4 rounded-2xl bg-[#F2FFFF] border border-[#155D5F]/20 flex items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate/50 block">
                Withdrawal Amount
              </span>
              <span className="text-2xl font-extrabold font-outfit text-[#155D5F] tabular-nums">
                {formatKoboToNaira(amountRaw)}
              </span>
              {(feeRaw !== undefined && feeRaw !== null && Number(feeRaw) > 0) && (
                <p className="text-[11px] font-medium text-slate/60 mt-0.5">
                  Fee: {formatKoboToNaira(feeRaw)}
                  {netRaw !== undefined && netRaw !== null
                    ? ` · Net Payout: ${formatKoboToNaira(netRaw)}`
                    : ""}
                </p>
              )}
            </div>
            <WithdrawalStatusBadge status={item.status} />
          </div>

          {/* Payout Bank Account Card */}
          <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-amber-600" />
                Payout Bank Account
              </span>
              {bank.accountNumber && (
                <button
                  type="button"
                  onClick={copyAccountNumber}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-amber-800 hover:bg-amber-100/60 transition-colors cursor-pointer"
                >
                  {copiedAcct ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy Account No.
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3.5 rounded-xl border border-amber-100">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate/50 block">
                  Bank Name
                </span>
                <span className="font-bold text-dark mt-0.5 block">
                  {bank.bankName}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate/50 block">
                  Account Number
                </span>
                <span className="font-mono font-extrabold text-sm text-[#155D5F] tracking-wider mt-0.5 block">
                  {bank.accountNumber || "—"}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate/50 block">
                  Account Name
                </span>
                <span className="font-bold text-dark mt-0.5 block">
                  {bank.accountName}
                </span>
              </div>
            </div>
          </div>

          {/* Details List */}
          <div className="rounded-2xl border border-border/40 divide-y divide-border/25">
            <div className="flex items-center justify-between px-4 py-3 gap-4">
              <span className="text-slate/60 font-semibold">User</span>
              <div className="text-right">
                <p className="font-bold text-dark">{user.fullName}</p>
                <p className="text-[11px] text-slate/60">{user.email}</p>
                {user.phone !== "—" && (
                  <p className="text-[11px] text-slate/50">{user.phone}</p>
                )}
                {user.userId && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push(`/dashboard/users/${user.userId}`);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#155D5F] hover:underline mt-0.5 cursor-pointer"
                  >
                    <UserIcon className="h-3 w-3" />
                    Open User Profile
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3 gap-4">
              <span className="text-slate/60 font-semibold">Funding Source</span>
              <span className="font-bold text-dark flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-[#155D5F]" />
                {sourceLabel}
              </span>
            </div>

            <div className="flex items-center justify-between px-4 py-3 gap-4">
              <span className="text-slate/60 font-semibold">
                Provider Reference
              </span>
              <span className="font-mono font-bold text-dark text-right break-all">
                {item.providerRef || item.reference || "—"}
              </span>
            </div>

            <div className="flex items-center justify-between px-4 py-3 gap-4">
              <span className="text-slate/60 font-semibold">Requested At</span>
              <span className="font-semibold text-dark">
                {item.createdAt
                  ? format(new Date(item.createdAt), "dd MMM yyyy, HH:mm:ss")
                  : "—"}
              </span>
            </div>

            {item.paidAt && (
              <div className="flex items-center justify-between px-4 py-3 gap-4">
                <span className="text-slate/60 font-semibold">Paid At</span>
                <span className="font-semibold text-emerald-700">
                  {format(new Date(item.paidAt), "dd MMM yyyy, HH:mm:ss")}
                </span>
              </div>
            )}

            {rejectionReason && (
              <div className="flex items-start justify-between px-4 py-3 gap-4 bg-rose-50/50">
                <span className="text-rose-700 font-bold shrink-0">
                  Rejection Reason
                </span>
                <span className="font-semibold text-rose-900 text-right">
                  {rejectionReason}
                </span>
              </div>
            )}

            {adminNote && (
              <div className="flex items-start justify-between px-4 py-3 gap-4">
                <span className="text-slate/60 font-semibold shrink-0">
                  Admin Note
                </span>
                <span className="font-medium text-dark text-right">
                  {adminNote}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border/40 bg-surface/20 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-xl text-xs font-bold px-4 h-10 cursor-pointer"
          >
            Close
          </Button>

          {actionable && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onRequestReject(item)}
                className="rounded-xl text-xs font-bold px-4 h-10 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1.5 cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject &amp; Refund
              </Button>
              <Button
                type="button"
                onClick={() => onRequestMarkPaid(item)}
                className="rounded-xl text-xs font-bold px-5 h-10 bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 cursor-pointer shadow-sm"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark as Paid
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Mark Paid Confirmation Modal ────────────────────────────────────────── */

interface MarkWithdrawalPaidModalProps {
  withdrawal: AdminWithdrawalItem | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export function MarkWithdrawalPaidModal({
  withdrawal,
  onClose,
  onSuccess,
}: MarkWithdrawalPaidModalProps) {
  const [markPaid, { isLoading }] = useMarkWithdrawalPaidMutation();
  const [providerRef, setProviderRef] = useState("");
  const [adminNote, setAdminNote] = useState("");

  useEffect(() => {
    if (withdrawal) {
      setProviderRef("");
      setAdminNote("");
    }
  }, [withdrawal?.id]);

  if (!withdrawal) return null;

  const user = getWithdrawalUserInfo(withdrawal);
  const bank = getWithdrawalBankInfo(withdrawal);
  const formattedAmount = formatKoboToNaira(
    withdrawal.amountKobo ?? withdrawal.amount ?? 0
  );

  const handleConfirm = async () => {
    if (isLoading) return;
    const trimmedRef = providerRef.trim();
    const trimmedNote = adminNote.trim();

    try {
      const res = await markPaid({
        id: withdrawal.id,
        ...(trimmedRef ? { providerRef: trimmedRef } : {}),
        ...(trimmedNote ? { adminNote: trimmedNote } : {}),
      }).unwrap();

      toast.success(
        res?.message || `Withdrawal of ${formattedAmount} marked as PAID.`
      );
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(
        err?.data?.message ||
          err?.message ||
          "Failed to mark withdrawal as paid."
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={() => !isLoading && onClose()}
    >
      <div
        className="bg-white rounded-[24px] w-full max-w-md shadow-2xl border border-border/50 overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-border/40 flex items-center justify-between bg-emerald-50/40">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold font-outfit text-dark">
              Mark Withdrawal as Paid
            </h3>
          </div>
          <button
            type="button"
            onClick={() => !isLoading && onClose()}
            disabled={isLoading}
            className="h-8 w-8 rounded-full flex items-center justify-center text-slate/50 hover:text-dark hover:bg-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {/* Mandatory Warning */}
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="font-medium leading-relaxed">
              Confirm you have already transferred the funds from the company
              bank account. This marks the withdrawal{" "}
              <span className="font-bold">PAID</span>, settles the held funds,
              and notifies the user.
            </p>
          </div>

          {/* Payout Summary */}
          <div className="p-3.5 rounded-xl bg-surface/60 border border-border/40 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate/60 font-semibold">Recipient</span>
              <span className="font-bold text-dark">{user.fullName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate/60 font-semibold">Amount</span>
              <span className="font-extrabold text-sm text-emerald-700 tabular-nums">
                {formattedAmount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate/60 font-semibold shrink-0">
                Payout Account
              </span>
              <span className="font-mono font-bold text-dark text-right truncate">
                {bank.bankName} &bull; {bank.accountNumber || "—"}
              </span>
            </div>
          </div>

          {/* Optional Provider Ref */}
          <div className="space-y-1.5">
            <Label htmlFor="mark-paid-ref" className="text-xs font-bold text-dark">
              Bank Transfer Reference{" "}
              <span className="text-slate/40 font-normal">(optional)</span>
            </Label>
            <Input
              id="mark-paid-ref"
              type="text"
              placeholder="e.g. MANUAL_WD_REF_001"
              value={providerRef}
              onChange={(e) => setProviderRef(e.target.value)}
              className="h-10 rounded-xl bg-surface/40 border-border/40 font-mono text-xs shadow-none"
            />
          </div>

          {/* Optional Admin Note */}
          <div className="space-y-1.5">
            <Label htmlFor="mark-paid-note" className="text-xs font-bold text-dark">
              Admin Note{" "}
              <span className="text-slate/40 font-normal">(optional)</span>
            </Label>
            <textarea
              id="mark-paid-note"
              rows={2}
              placeholder="e.g. Transferred manually via company bank account"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              className="w-full rounded-xl bg-surface/40 border border-border/40 px-3.5 py-2.5 text-xs font-medium text-dark placeholder:text-slate/40 focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border/40 bg-surface/20 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
            className="rounded-xl text-xs font-bold px-4 h-10 cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isLoading}
            className="rounded-xl text-xs font-bold px-5 h-10 bg-emerald-600 hover:bg-emerald-700 text-white gap-2 cursor-pointer shadow-sm"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Marking Paid...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirm Paid ({formattedAmount})
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ─── Reject Withdrawal Confirmation Modal ────────────────────────────────── */

interface RejectWithdrawalModalProps {
  withdrawal: AdminWithdrawalItem | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export function RejectWithdrawalModal({
  withdrawal,
  onClose,
  onSuccess,
}: RejectWithdrawalModalProps) {
  const [rejectWithdrawal, { isLoading }] = useRejectWithdrawalMutation();
  const [reason, setReason] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [reasonError, setReasonError] = useState("");

  useEffect(() => {
    if (withdrawal) {
      setReason("");
      setAdminNote("");
      setReasonError("");
    }
  }, [withdrawal?.id]);

  if (!withdrawal) return null;

  const user = getWithdrawalUserInfo(withdrawal);
  const bank = getWithdrawalBankInfo(withdrawal);
  const formattedAmount = formatKoboToNaira(
    withdrawal.amountKobo ?? withdrawal.amount ?? 0
  );

  const handleReject = async () => {
    if (isLoading) return;
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setReasonError("Rejection reason is required.");
      return;
    }

    const trimmedNote = adminNote.trim();

    try {
      const res = await rejectWithdrawal({
        id: withdrawal.id,
        reason: trimmedReason,
        ...(trimmedNote ? { adminNote: trimmedNote } : {}),
      }).unwrap();

      toast.success(
        res?.message ||
          `Withdrawal of ${formattedAmount} rejected and funds released.`
      );
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(
        err?.data?.message || err?.message || "Failed to reject withdrawal."
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={() => !isLoading && onClose()}
    >
      <div
        className="bg-white rounded-[24px] w-full max-w-md shadow-2xl border border-border/50 overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-border/40 flex items-center justify-between bg-rose-50/50">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <XCircle className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold font-outfit text-dark">
              Reject Withdrawal Request
            </h3>
          </div>
          <button
            type="button"
            onClick={() => !isLoading && onClose()}
            disabled={isLoading}
            className="h-8 w-8 rounded-full flex items-center justify-center text-slate/50 hover:text-dark hover:bg-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {/* Mandatory Explanation Banner */}
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <p className="font-medium leading-relaxed">
              Rejecting this request{" "}
              <span className="font-bold">
                releases the wallet hold (or refunds the portfolio balance)
              </span>{" "}
              and notifies the user with the rejection reason below.
            </p>
          </div>

          {/* Summary */}
          <div className="p-3.5 rounded-xl bg-surface/60 border border-border/40 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate/60 font-semibold">User</span>
              <span className="font-bold text-dark">{user.fullName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate/60 font-semibold">Amount</span>
              <span className="font-extrabold text-sm text-dark tabular-nums">
                {formattedAmount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate/60 font-semibold shrink-0">
                Payout Account
              </span>
              <span className="font-mono font-semibold text-dark text-right truncate">
                {bank.bankName} &bull; {bank.accountNumber || "—"}
              </span>
            </div>
          </div>

          {/* Required Reason */}
          <div className="space-y-1.5">
            <Label htmlFor="reject-reason" className="text-xs font-bold text-dark">
              Rejection Reason <span className="text-red-500">*</span>
            </Label>
            <textarea
              id="reject-reason"
              rows={2}
              placeholder="e.g. Invalid payout bank account name mismatch"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError("");
              }}
              className={`w-full rounded-xl bg-surface/40 border px-3.5 py-2.5 text-xs font-medium text-dark placeholder:text-slate/40 focus:outline-none focus:ring-2 resize-none ${
                reasonError
                  ? "border-red-400 focus:ring-red-200"
                  : "border-border/40 focus:ring-rose-200"
              }`}
            />
            {reasonError && (
              <p className="text-[11px] font-semibold text-red-600">
                {reasonError}
              </p>
            )}
          </div>

          {/* Optional Internal Admin Note */}
          <div className="space-y-1.5">
            <Label htmlFor="reject-admin-note" className="text-xs font-bold text-dark">
              Internal Admin Note{" "}
              <span className="text-slate/40 font-normal">(optional)</span>
            </Label>
            <textarea
              id="reject-admin-note"
              rows={2}
              placeholder="e.g. User asked to re-submit with verified bank account"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              className="w-full rounded-xl bg-surface/40 border border-border/40 px-3.5 py-2.5 text-xs font-medium text-dark placeholder:text-slate/40 focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border/40 bg-surface/20 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
            className="rounded-xl text-xs font-bold px-4 h-10 cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleReject}
            disabled={isLoading}
            className="rounded-xl text-xs font-bold px-5 h-10 bg-rose-600 hover:bg-rose-700 text-white gap-2 cursor-pointer shadow-sm"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Rejecting...
              </>
            ) : (
              <>
                <XCircle className="h-3.5 w-3.5" />
                Reject &amp; Release Hold
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
