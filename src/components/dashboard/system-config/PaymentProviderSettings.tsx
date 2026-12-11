"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  Save,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useUpdateSystemConfigByKeyMutation } from "@/lib/redux/features/adminApi";

export type ActivePaymentProvider = "MANUAL" | "PAGA";

interface PaymentConfigValues {
  ACTIVE_PAYMENT_PROVIDER: ActivePaymentProvider;
  MANUAL_DEPOSIT_BANK_NAME: string;
  MANUAL_DEPOSIT_ACCOUNT_NUMBER: string;
  MANUAL_DEPOSIT_ACCOUNT_NAME: string;
}

interface PaymentProviderSettingsProps {
  configMap: Record<string, string>;
  fallbackProvider?: string;
  isLoading?: boolean;
  onSaved?: (newProvider: ActivePaymentProvider) => Promise<void> | void;
}

export function PaymentProviderSettings({
  configMap,
  fallbackProvider,
  isLoading,
  onSaved,
}: PaymentProviderSettingsProps) {
  const [updateSystemConfigByKey] = useUpdateSystemConfigByKeyMutation();

  const [values, setValues] = useState<PaymentConfigValues>({
    ACTIVE_PAYMENT_PROVIDER: "PAGA",
    MANUAL_DEPOSIT_BANK_NAME: "",
    MANUAL_DEPOSIT_ACCOUNT_NUMBER: "",
    MANUAL_DEPOSIT_ACCOUNT_NAME: "",
  });

  const [originalValues, setOriginalValues] = useState<PaymentConfigValues>({
    ACTIVE_PAYMENT_PROVIDER: "PAGA",
    MANUAL_DEPOSIT_BANK_NAME: "",
    MANUAL_DEPOSIT_ACCOUNT_NUMBER: "",
    MANUAL_DEPOSIT_ACCOUNT_NAME: "",
  });

  const [errors, setErrors] = useState<{
    bankName?: string;
    accountNumber?: string;
    accountName?: string;
  }>({});

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const rawProvider = String(
      configMap["ACTIVE_PAYMENT_PROVIDER"] || fallbackProvider || "PAGA"
    )
      .toUpperCase()
      .trim();

    const normalizedProvider: ActivePaymentProvider =
      rawProvider === "MANUAL" ? "MANUAL" : "PAGA";

    const loaded: PaymentConfigValues = {
      ACTIVE_PAYMENT_PROVIDER: normalizedProvider,
      MANUAL_DEPOSIT_BANK_NAME: configMap["MANUAL_DEPOSIT_BANK_NAME"] ?? "",
      MANUAL_DEPOSIT_ACCOUNT_NUMBER:
        configMap["MANUAL_DEPOSIT_ACCOUNT_NUMBER"] ?? "",
      MANUAL_DEPOSIT_ACCOUNT_NAME:
        configMap["MANUAL_DEPOSIT_ACCOUNT_NAME"] ?? "",
    };

    setValues(loaded);
    setOriginalValues(loaded);
    setErrors({});
  }, [configMap, fallbackProvider]);

  const isManualSelected = values.ACTIVE_PAYMENT_PROVIDER === "MANUAL";
  const isManualCurrentlyActive =
    originalValues.ACTIVE_PAYMENT_PROVIDER === "MANUAL";

  const hasChanges =
    values.ACTIVE_PAYMENT_PROVIDER !== originalValues.ACTIVE_PAYMENT_PROVIDER ||
    values.MANUAL_DEPOSIT_BANK_NAME.trim() !==
      originalValues.MANUAL_DEPOSIT_BANK_NAME.trim() ||
    values.MANUAL_DEPOSIT_ACCOUNT_NUMBER.trim() !==
      originalValues.MANUAL_DEPOSIT_ACCOUNT_NUMBER.trim() ||
    values.MANUAL_DEPOSIT_ACCOUNT_NAME.trim() !==
      originalValues.MANUAL_DEPOSIT_ACCOUNT_NAME.trim();

  const validate = (): boolean => {
    const nextErrors: {
      bankName?: string;
      accountNumber?: string;
      accountName?: string;
    } = {};

    const bankName = values.MANUAL_DEPOSIT_BANK_NAME.trim();
    const accountNumber = values.MANUAL_DEPOSIT_ACCOUNT_NUMBER.trim();
    const accountName = values.MANUAL_DEPOSIT_ACCOUNT_NAME.trim();

    if (values.ACTIVE_PAYMENT_PROVIDER === "MANUAL") {
      if (!bankName) {
        nextErrors.bankName =
          "Bank name is required when Manual Mode is active.";
      }
      if (!accountNumber) {
        nextErrors.accountNumber =
          "10-digit account number is required when Manual Mode is active.";
      } else if (!/^\d{10}$/.test(accountNumber)) {
        nextErrors.accountNumber =
          "Account number must be exactly 10 numeric digits.";
      }
      if (!accountName) {
        nextErrors.accountName =
          "Account name is required when Manual Mode is active.";
      }
    } else if (accountNumber && !/^\d{10}$/.test(accountNumber)) {
      nextErrors.accountNumber =
        "Account number must be exactly 10 numeric digits.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      toast.error(
        "Please complete valid bank account details before enabling Manual Mode."
      );
      return;
    }

    const trimmed: PaymentConfigValues = {
      ACTIVE_PAYMENT_PROVIDER: values.ACTIVE_PAYMENT_PROVIDER,
      MANUAL_DEPOSIT_BANK_NAME: values.MANUAL_DEPOSIT_BANK_NAME.trim(),
      MANUAL_DEPOSIT_ACCOUNT_NUMBER: values.MANUAL_DEPOSIT_ACCOUNT_NUMBER.trim(),
      MANUAL_DEPOSIT_ACCOUNT_NAME: values.MANUAL_DEPOSIT_ACCOUNT_NAME.trim(),
    };

    // Save bank details FIRST so switching ACTIVE_PAYMENT_PROVIDER to MANUAL
    // never happens with blank bank account records on the backend.
    const orderedKeys: Array<keyof PaymentConfigValues> = [
      "MANUAL_DEPOSIT_BANK_NAME",
      "MANUAL_DEPOSIT_ACCOUNT_NUMBER",
      "MANUAL_DEPOSIT_ACCOUNT_NAME",
      "ACTIVE_PAYMENT_PROVIDER",
    ];

    const updates = orderedKeys.filter(
      (key) => trimmed[key] !== originalValues[key].trim()
    );

    if (updates.length === 0) {
      toast.info("No payment provider changes to save.");
      return;
    }

    setIsSaving(true);
    const failedKeys: { key: string; message: string }[] = [];

    try {
      for (const key of updates) {
        try {
          await updateSystemConfigByKey({
            key,
            value: trimmed[key],
          }).unwrap();
        } catch (err: any) {
          const message =
            err?.data?.message ||
            err?.message ||
            "Failed to update setting";
          failedKeys.push({ key, message });
          // If a bank detail failed and we are trying to activate MANUAL, stop before toggling provider
          if (
            key !== "ACTIVE_PAYMENT_PROVIDER" &&
            trimmed.ACTIVE_PAYMENT_PROVIDER === "MANUAL"
          ) {
            break;
          }
        }
      }

      if (failedKeys.length > 0) {
        failedKeys.forEach(({ key, message }) => {
          toast.error(`Failed to update ${key}: ${message}`);
        });
      } else {
        setOriginalValues(trimmed);
        setValues(trimmed);
        toast.success(
          trimmed.ACTIVE_PAYMENT_PROVIDER === "MANUAL"
            ? "Payment settings saved — Manual Mode is now active."
            : "Payment settings saved — Paga Gateway is active."
        );
        if (onSaved) {
          await onSaved(trimmed.ACTIVE_PAYMENT_PROVIDER);
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-surface/30 border border-border/50 rounded-[20px] p-6 lg:p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#155D5F]/10 text-[#155D5F] flex items-center justify-center shrink-0">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-lg font-bold text-dark font-outfit">
                Payment Provider &amp; Manual Deposit Settings
              </h3>
              {isManualCurrentlyActive ? (
                <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-bold px-2.5 py-0.5 rounded-full text-[11px] flex items-center gap-1.5 shadow-none">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                  Manual Mode Active
                </Badge>
              ) : (
                <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold px-2.5 py-0.5 rounded-full text-[11px] flex items-center gap-1.5 shadow-none">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Paga Gateway Active
                </Badge>
              )}
            </div>
            <p className="text-xs font-medium text-slate/60 mt-1">
              Switch between automated Paga processing and Manual bank transfer
              mode, and configure the company receiving account shown to users.
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={handleSave}
          disabled={isLoading || isSaving || !hasChanges}
          className="bg-[#155D5F] hover:bg-[#155D5F]/90 text-white rounded-xl h-10 px-6 font-bold text-xs shadow-sm transition-all active:scale-95 cursor-pointer shrink-0 disabled:opacity-50"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          Save Payment Settings
        </Button>
      </div>

      {/* Provider Mode Selector */}
      <div className="p-5 bg-white border border-border/50 rounded-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <Label className="text-sm font-bold text-dark block">
              Active Payment Provider
            </Label>
            <span className="text-xs font-medium text-slate/60">
              Controls how user deposits and withdrawals are processed across
              the platform.
            </span>
          </div>

          <div className="inline-flex bg-surface p-1 rounded-xl border border-border/40 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setValues((prev) => ({
                  ...prev,
                  ACTIVE_PAYMENT_PROVIDER: "PAGA",
                }));
                setErrors({});
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                values.ACTIVE_PAYMENT_PROVIDER === "PAGA"
                  ? "bg-white text-[#155D5F] shadow-sm border border-border/30"
                  : "text-slate/60 hover:text-dark"
              }`}
            >
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  values.ACTIVE_PAYMENT_PROVIDER === "PAGA"
                    ? "text-emerald-600"
                    : "text-slate/40"
                }`}
              />
              PAGA (Automated)
            </button>
            <button
              type="button"
              onClick={() =>
                setValues((prev) => ({
                  ...prev,
                  ACTIVE_PAYMENT_PROVIDER: "MANUAL",
                }))
              }
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                values.ACTIVE_PAYMENT_PROVIDER === "MANUAL"
                  ? "bg-white text-amber-700 shadow-sm border border-amber-200/70"
                  : "text-slate/60 hover:text-dark"
              }`}
            >
              <Building2
                className={`h-3.5 w-3.5 ${
                  values.ACTIVE_PAYMENT_PROVIDER === "MANUAL"
                    ? "text-amber-600"
                    : "text-slate/40"
                }`}
              />
              MANUAL (Bank Transfer)
            </button>
          </div>
        </div>

        {isManualSelected && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="font-medium leading-relaxed">
              <span className="font-bold">Manual Mode selected:</span> Users
              will be shown the bank details below for deposits (credited
              manually via User Management) and withdrawals will enter the{" "}
              <span className="font-bold">Pending Manual Withdrawals</span>{" "}
              queue for manual payout settlement.
            </p>
          </div>
        )}
      </div>

      {/* Company Manual Deposit Bank Account Details */}
      <div className="p-5 bg-white border border-border/50 rounded-xl space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-dark">
              Manual Deposit Bank Account Details
            </h4>
            <p className="text-xs font-medium text-slate/60 mt-0.5">
              Displayed to users when Manual Mode is active. All fields are
              required to enable Manual Mode.
            </p>
          </div>
          {isManualSelected && (
            <Badge className="bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-none">
              Required for Manual Mode
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Bank Name */}
          <div className="space-y-2">
            <Label
              htmlFor="manual-bank-name"
              className="text-xs font-bold text-dark"
            >
              Bank Name{" "}
              {isManualSelected && <span className="text-red-500">*</span>}
            </Label>
            <Input
              id="manual-bank-name"
              type="text"
              placeholder="e.g. Providus Bank"
              value={values.MANUAL_DEPOSIT_BANK_NAME}
              onChange={(e) => {
                setValues((prev) => ({
                  ...prev,
                  MANUAL_DEPOSIT_BANK_NAME: e.target.value,
                }));
                if (errors.bankName) {
                  setErrors((prev) => ({ ...prev, bankName: undefined }));
                }
              }}
              className={`h-11 bg-surface/50 rounded-xl px-4 text-sm font-medium shadow-none ${
                errors.bankName
                  ? "border-red-400 focus-visible:ring-red-200"
                  : "border-border/30 focus-visible:ring-primary/20"
              }`}
            />
            {errors.bankName && (
              <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1">
                <ShieldAlert className="h-3 w-3 shrink-0" />
                {errors.bankName}
              </p>
            )}
          </div>

          {/* Account Number */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label
                htmlFor="manual-account-number"
                className="text-xs font-bold text-dark"
              >
                Account Number (10 digits){" "}
                {isManualSelected && <span className="text-red-500">*</span>}
              </Label>
              <span
                className={`text-[10px] font-bold tabular-nums ${
                  values.MANUAL_DEPOSIT_ACCOUNT_NUMBER.length === 10
                    ? "text-emerald-600"
                    : "text-slate/50"
                }`}
              >
                {values.MANUAL_DEPOSIT_ACCOUNT_NUMBER.length}/10
              </span>
            </div>
            <Input
              id="manual-account-number"
              type="text"
              inputMode="numeric"
              maxLength={10}
              placeholder="e.g. 1304567890"
              value={values.MANUAL_DEPOSIT_ACCOUNT_NUMBER}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 10);
                setValues((prev) => ({
                  ...prev,
                  MANUAL_DEPOSIT_ACCOUNT_NUMBER: digitsOnly,
                }));
                if (errors.accountNumber) {
                  setErrors((prev) => ({ ...prev, accountNumber: undefined }));
                }
              }}
              className={`h-11 bg-surface/50 rounded-xl px-4 text-sm font-mono font-semibold tracking-wider shadow-none ${
                errors.accountNumber
                  ? "border-red-400 focus-visible:ring-red-200"
                  : "border-border/30 focus-visible:ring-primary/20"
              }`}
            />
            {errors.accountNumber && (
              <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1">
                <ShieldAlert className="h-3 w-3 shrink-0" />
                {errors.accountNumber}
              </p>
            )}
          </div>

          {/* Account Name */}
          <div className="space-y-2">
            <Label
              htmlFor="manual-account-name"
              className="text-xs font-bold text-dark"
            >
              Account Name{" "}
              {isManualSelected && <span className="text-red-500">*</span>}
            </Label>
            <Input
              id="manual-account-name"
              type="text"
              placeholder="e.g. Wealthconomy Limited"
              value={values.MANUAL_DEPOSIT_ACCOUNT_NAME}
              onChange={(e) => {
                setValues((prev) => ({
                  ...prev,
                  MANUAL_DEPOSIT_ACCOUNT_NAME: e.target.value,
                }));
                if (errors.accountName) {
                  setErrors((prev) => ({ ...prev, accountName: undefined }));
                }
              }}
              className={`h-11 bg-surface/50 rounded-xl px-4 text-sm font-medium shadow-none ${
                errors.accountName
                  ? "border-red-400 focus-visible:ring-red-200"
                  : "border-border/30 focus-visible:ring-primary/20"
              }`}
            />
            {errors.accountName && (
              <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1">
                <ShieldAlert className="h-3 w-3 shrink-0" />
                {errors.accountName}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
