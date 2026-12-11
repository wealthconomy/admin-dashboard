"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateManualDepositMutation } from "@/lib/redux/features/paymentsApi";
import { useUploadFileMutation } from "@/lib/redux/features/adminApi";
import { formatKoboToNaira, nairaToKoboString } from "@/lib/utils";

export interface ManualDepositTargetUser {
  id: string;
  name: string;
  email: string;
  walletBalanceKobo?: string | number | null;
}

interface ManualDepositModalProps {
  user: ManualDepositTargetUser | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

function isValidHttpUrl(val: string): boolean {
  try {
    const parsed = new URL(val);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function generateDefaultRef(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MANUAL_TRF_${y}${m}${d}_${rand}`;
}

export function ManualDepositModal({
  user,
  isOpen,
  onClose,
  onSuccess,
}: ManualDepositModalProps) {
  const [createManualDeposit, { isLoading: isSubmitting }] =
    useCreateManualDepositMutation();
  const [uploadFile, { isLoading: isUploading }] = useUploadFileMutation();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [amountNaira, setAmountNaira] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [fieldErrors, setFieldErrors] = useState<{
    amount?: string;
    receiptUrl?: string;
  }>({});

  useEffect(() => {
    if (isOpen) {
      setAmountNaira("");
      setReference("");
      setNote("");
      setReceiptUrl("");
      setStep("form");
      setFieldErrors({});
    }
  }, [isOpen, user?.id]);

  if (!isOpen || !user) return null;

  const koboString = nairaToKoboString(amountNaira);
  const formattedPreview = koboString ? formatKoboToNaira(koboString) : null;

  const validateForm = (): boolean => {
    const nextErrors: { amount?: string; receiptUrl?: string } = {};

    if (!koboString) {
      nextErrors.amount = "Enter a valid positive amount in Naira.";
    }

    const trimmedReceipt = receiptUrl.trim();
    if (trimmedReceipt && !isValidHttpUrl(trimmedReceipt)) {
      nextErrors.receiptUrl =
        "Please provide a valid http:// or https:// receipt URL, or leave blank.";
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleProceedToConfirm = () => {
    if (!validateForm()) return;
    setStep("confirm");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("Receipt file must be smaller than 10MB.");
      if (e.target) e.target.value = "";
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await uploadFile(formData).unwrap();
      const cloudUrl =
        res?.data?.url ||
        res?.url ||
        res?.data?.fileUrl ||
        res?.fileUrl ||
        (typeof res?.data === "string" ? res.data : "");

      if (!cloudUrl) {
        toast.error("Upload succeeded but no file URL was returned.");
        return;
      }

      setReceiptUrl(cloudUrl);
      setFieldErrors((prev) => ({ ...prev, receiptUrl: undefined }));
      toast.success("Receipt uploaded successfully.");
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to upload receipt file.");
    } finally {
      if (e.target) e.target.value = "";
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting || !koboString) return;

    const trimmedRef = reference.trim();
    const trimmedNote = note.trim();
    const trimmedReceipt = receiptUrl.trim();

    try {
      const res = await createManualDeposit({
        userId: user.id,
        amountKobo: koboString,
        ...(trimmedRef ? { reference: trimmedRef } : {}),
        ...(trimmedNote ? { note: trimmedNote } : {}),
        ...(trimmedReceipt ? { receiptUrl: trimmedReceipt } : {}),
      }).unwrap();

      toast.success(
        res?.message ||
          `Credited ${formatKoboToNaira(koboString)} to ${user.name}'s wallet.`
      );
      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(
        err?.data?.message ||
          err?.message ||
          "Failed to credit user wallet. Please try again."
      );
    }
  };

  const handleClose = () => {
    if (isSubmitting || isUploading) return;
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-[24px] w-full max-w-lg shadow-2xl border border-border/50 overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-border/40 flex items-center justify-between bg-surface/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#155D5F]/10 text-[#155D5F] flex items-center justify-center shrink-0">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold font-outfit text-dark">
                {step === "form"
                  ? "Manual Deposit — Credit Wallet"
                  : "Confirm Manual Wallet Credit"}
              </h3>
              <p className="text-[11px] font-medium text-slate/60">
                {step === "form"
                  ? "Credit verified offline bank transfer funds directly to the user's wallet."
                  : "Review all details carefully before crediting this wallet."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting || isUploading}
            className="h-8 w-8 rounded-full flex items-center justify-center text-slate/50 hover:text-dark hover:bg-surface transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Target User Summary */}
          <div className="p-4 rounded-2xl bg-surface/60 border border-border/40 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate/50 block">
                Target User
              </span>
              <p className="text-sm font-bold text-dark truncate mt-0.5">
                {user.name || "Unnamed User"}
              </p>
              <p className="text-xs font-medium text-slate/60 truncate">
                {user.email || "—"}
              </p>
            </div>
            {user.walletBalanceKobo !== undefined &&
              user.walletBalanceKobo !== null && (
                <div className="text-right shrink-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate/50 block">
                    Current Wallet
                  </span>
                  <span className="text-sm font-bold text-[#155D5F] tabular-nums">
                    {formatKoboToNaira(user.walletBalanceKobo)}
                  </span>
                </div>
              )}
          </div>

          {step === "form" ? (
            <div className="space-y-4">
              {/* Amount (₦) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="manual-deposit-amount"
                    className="text-xs font-bold text-dark"
                  >
                    Amount (₦) <span className="text-red-500">*</span>
                  </Label>
                  {formattedPreview && (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full tabular-nums">
                      {formattedPreview}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate/50">
                    ₦
                  </span>
                  <Input
                    id="manual-deposit-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="e.g. 5000.00"
                    value={amountNaira}
                    onChange={(e) => {
                      setAmountNaira(e.target.value);
                      if (fieldErrors.amount) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          amount: undefined,
                        }));
                      }
                    }}
                    className={`h-11 pl-8 pr-4 rounded-xl bg-surface/40 text-sm font-semibold tabular-nums shadow-none ${
                      fieldErrors.amount
                        ? "border-red-400 focus-visible:ring-red-200"
                        : "border-border/40 focus-visible:ring-primary/20"
                    }`}
                  />
                </div>
                {fieldErrors.amount ? (
                  <p className="text-[11px] font-semibold text-red-600">
                    {fieldErrors.amount}
                  </p>
                ) : (
                  koboString && (
                    <p className="text-[11px] font-medium text-slate/50">
                      Will send{" "}
                      <span className="font-mono font-bold text-dark">
                        {koboString}
                      </span>{" "}
                      kobo to the backend.
                    </p>
                  )
                )}
              </div>

              {/* Transfer / Receipt Reference */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="manual-deposit-ref"
                    className="text-xs font-bold text-dark"
                  >
                    Transfer / Receipt Reference{" "}
                    <span className="text-slate/40 font-normal">(optional)</span>
                  </Label>
                  <button
                    type="button"
                    onClick={() => setReference(generateDefaultRef())}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#155D5F] hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    Generate Ref
                  </button>
                </div>
                <Input
                  id="manual-deposit-ref"
                  type="text"
                  placeholder="MANUAL_TRF_20261211_001"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="h-11 rounded-xl bg-surface/40 border-border/40 text-sm font-mono font-medium shadow-none focus-visible:ring-primary/20"
                />
                <p className="text-[11px] font-medium text-slate/50">
                  Used as an idempotency key so duplicate submissions with the
                  same reference won&apos;t double-credit.
                </p>
              </div>

              {/* Admin Note */}
              <div className="space-y-1.5">
                <Label
                  htmlFor="manual-deposit-note"
                  className="text-xs font-bold text-dark"
                >
                  Admin Note{" "}
                  <span className="text-slate/40 font-normal">(optional)</span>
                </Label>
                <textarea
                  id="manual-deposit-note"
                  rows={2}
                  placeholder="e.g. Verified bank transfer receipt via support chat"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-xl bg-surface/40 border border-border/40 px-3.5 py-2.5 text-sm font-medium text-dark placeholder:text-slate/40 focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                />
              </div>

              {/* Receipt URL or File Upload */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="manual-deposit-receipt"
                    className="text-xs font-bold text-dark"
                  >
                    Receipt URL{" "}
                    <span className="text-slate/40 font-normal">(optional)</span>
                  </Label>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#155D5F] hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {isUploading ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Upload className="h-3 w-3" />
                      )}
                      {isUploading ? "Uploading..." : "Upload Receipt"}
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Input
                    id="manual-deposit-receipt"
                    type="url"
                    placeholder="https://cdn.wealthconomy.com/receipts/..."
                    value={receiptUrl}
                    onChange={(e) => {
                      setReceiptUrl(e.target.value);
                      if (fieldErrors.receiptUrl) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          receiptUrl: undefined,
                        }));
                      }
                    }}
                    className={`h-11 rounded-xl bg-surface/40 text-xs font-medium pr-9 shadow-none ${
                      fieldErrors.receiptUrl
                        ? "border-red-400 focus-visible:ring-red-200"
                        : "border-border/40 focus-visible:ring-primary/20"
                    }`}
                  />
                  {receiptUrl && (
                    <button
                      type="button"
                      onClick={() => setReceiptUrl("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate/40 hover:text-dark cursor-pointer"
                      title="Clear receipt URL"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {fieldErrors.receiptUrl && (
                  <p className="text-[11px] font-semibold text-red-600">
                    {fieldErrors.receiptUrl}
                  </p>
                )}
                {receiptUrl && isValidHttpUrl(receiptUrl.trim()) && (
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-[11px]">
                    <span className="flex items-center gap-1.5 font-semibold text-emerald-800 truncate">
                      <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                      Receipt attached
                    </span>
                    <a
                      href={receiptUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#155D5F] hover:underline shrink-0 ml-2"
                    >
                      Preview <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Step 2: Confirmation View */
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="font-medium leading-relaxed">
                  Please confirm you have verified the incoming transfer in the
                  company bank account. Submitting will immediately credit{" "}
                  <span className="font-bold">
                    {formattedPreview || "₦0.00"}
                  </span>{" "}
                  to <span className="font-bold">{user.name}</span>&apos;s
                  wallet.
                </p>
              </div>

              <div className="rounded-2xl border border-border/50 divide-y divide-border/30 bg-white text-xs">
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-slate/60 font-semibold">
                    Credit Amount
                  </span>
                  <span className="text-base font-extrabold text-emerald-700 tabular-nums">
                    +{formattedPreview}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-slate/60 font-semibold">
                    Amount (Kobo)
                  </span>
                  <span className="font-mono font-bold text-dark">
                    {koboString}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 gap-4">
                  <span className="text-slate/60 font-semibold shrink-0">
                    Reference
                  </span>
                  <span className="font-mono font-semibold text-dark truncate">
                    {reference.trim() || "Auto-generated by server"}
                  </span>
                </div>
                {note.trim() && (
                  <div className="flex items-start justify-between px-4 py-3 gap-4">
                    <span className="text-slate/60 font-semibold shrink-0">
                      Admin Note
                    </span>
                    <span className="font-medium text-dark text-right">
                      {note.trim()}
                    </span>
                  </div>
                )}
                {receiptUrl.trim() && (
                  <div className="flex items-center justify-between px-4 py-3 gap-4">
                    <span className="text-slate/60 font-semibold shrink-0">
                      Receipt
                    </span>
                    <a
                      href={receiptUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#155D5F] hover:underline truncate"
                    >
                      View Attachment <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border/40 bg-surface/20 flex items-center justify-end gap-2.5 shrink-0">
          {step === "form" ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isUploading}
                className="rounded-xl text-xs font-bold px-4 h-10 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleProceedToConfirm}
                disabled={isUploading || !koboString}
                className="rounded-xl text-xs font-bold px-5 h-10 bg-[#155D5F] hover:bg-[#155D5F]/90 text-white cursor-pointer shadow-sm"
              >
                Review &amp; Credit
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep("form")}
                disabled={isSubmitting}
                className="rounded-xl text-xs font-bold px-4 h-10 cursor-pointer"
              >
                Back
              </Button>
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="rounded-xl text-xs font-bold px-5 h-10 bg-[#155D5F] hover:bg-[#155D5F]/90 text-white gap-2 cursor-pointer shadow-sm"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Crediting Wallet...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm &amp; Credit {formattedPreview}
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
