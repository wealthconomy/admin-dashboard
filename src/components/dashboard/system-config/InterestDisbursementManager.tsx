"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Coins,
  Play,
  RotateCw,
  Loader2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ArrowRight,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useGetInterestDisbursementsQuery } from "@/lib/redux/features/adminApi";
import { useInterestDisbursement } from "@/context/InterestDisbursementContext";
import { format } from "date-fns";

export function InterestDisbursementManager() {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const { isDisbursing, startBackgroundDisbursement } = useInterestDisbursement();
  const wasDisbursingRef = useRef(isDisbursing);

  const {
    data: disbursementsResponse,
    isLoading: isLogsLoading,
    isFetching: isLogsFetching,
    refetch,
  } = useGetInterestDisbursementsQuery({ limit: 10 });

  // Automatically refresh logs as soon as a background disbursement finishes
  useEffect(() => {
    if (wasDisbursingRef.current && !isDisbursing) {
      refetch();
    }
    wasDisbursingRef.current = isDisbursing;
  }, [isDisbursing, refetch]);

  // Safe extraction of items
  const rawData: any = disbursementsResponse?.data || disbursementsResponse;
  const logs: any[] = Array.isArray(rawData?.items)
    ? rawData.items
    : Array.isArray(rawData)
    ? rawData
    : [];

  // Check if disbursement has run for today
  const today = new Date();
  const todayDateString = today.toDateString();

  const hasRunToday = logs.some((log: any) => {
    if (log.createdAt) {
      const d = new Date(log.createdAt);
      if (d.toDateString() === todayDateString) return true;
    }
    if (log.year && log.month && log.day !== undefined && log.day !== null) {
      return (
        log.year === today.getFullYear() &&
        log.month === today.getMonth() + 1 &&
        log.day === today.getDate()
      );
    }
    return false;
  });

  const latestLog = logs.length > 0 ? logs[0] : null;
  const lastProcessedTime = latestLog?.createdAt
    ? format(new Date(latestLog.createdAt), "HH:mm, dd MMM")
    : null;

  const handleTrigger = () => {
    setIsConfirmOpen(false);
    startBackgroundDisbursement();
  };

  const formatNaira = (koboVal: any) => {
    if (!koboVal && koboVal !== 0) return "₦0.00";
    const num = Number(koboVal) / 100;
    return `₦${num.toLocaleString("en-NG", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <div className="bg-surface/30 border border-border/50 rounded-[20px] p-6 lg:p-8 space-y-6">
      {/* Header & Trigger Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#155D5F]/10 text-[#155D5F] flex items-center justify-center font-bold">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-dark font-outfit flex flex-wrap items-center gap-2">
                Interest Disbursement Engine
                <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  Automated Daily Cron Active
                </Badge>
                {isDisbursing ? (
                  <Badge className="bg-[#155D5F]/10 text-[#155D5F] border border-[#155D5F]/25 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin text-[#155D5F]" />
                    Running in Background
                  </Badge>
                ) : hasRunToday ? (
                  <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Today's Run Complete {lastProcessedTime ? `(${lastProcessedTime})` : ""}
                  </Badge>
                ) : (
                  <Badge className="bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Clock className="w-3 h-3 text-amber-600" />
                    Today's Run Pending
                  </Badge>
                )}
              </h3>
              <p className="text-xs font-medium text-slate/60 mt-0.5">
                Calculates and credits daily yield to user portfolio balances based on active tiers and rates.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLogsLoading || isLogsFetching}
            className="h-10 px-3.5 rounded-xl border-border/40 text-xs font-bold text-slate/70 hover:bg-white hover:text-dark transition-all gap-1.5 cursor-pointer shadow-none"
          >
            <RotateCw className={`h-3.5 w-3.5 ${isLogsFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Button
            type="button"
            onClick={() => setIsConfirmOpen(true)}
            disabled={isDisbursing || hasRunToday}
            title={
              isDisbursing
                ? "Interest disbursement is currently running in the background. You can continue working on other pages."
                : hasRunToday
                ? "Interest has already been disbursed for today. The midnight cron will execute next cycle."
                : "Manually execute interest calculation and balance credits for eligible portfolios in the background."
            }
            className={`h-10 px-4 rounded-xl text-xs font-bold gap-2 transition-all shadow-sm ${
              isDisbursing
                ? "bg-[#155D5F]/10 text-[#155D5F] border border-[#155D5F]/25 cursor-not-allowed hover:bg-[#155D5F]/10"
                : hasRunToday
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-not-allowed hover:bg-emerald-50 opacity-90"
                : "bg-[#155D5F] hover:bg-[#155D5F]/90 text-white cursor-pointer"
            }`}
          >
            {isDisbursing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Disbursing in Background...
              </>
            ) : hasRunToday ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Disbursed for Today
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Run Disbursement Now
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Non-blocking Background Progress Notice */}
      {isDisbursing && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#155D5F]/5 border border-[#155D5F]/20 text-xs text-dark animate-in fade-in duration-200">
          <Loader2 className="h-4 w-4 text-[#155D5F] animate-spin shrink-0" />
          <p className="font-medium leading-relaxed">
            <span className="font-bold text-[#155D5F]">Disbursement is running in the background.</span>{" "}
            You can freely switch tabs or navigate to other sections of the admin panel — a notification will pop up once it completes.
          </p>
        </div>
      )}

      {/* Info Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-white border border-border/50 rounded-xl space-y-1">
          <div className="flex items-center gap-2 text-slate/60 text-xs font-bold uppercase tracking-wider">
            <Clock className="w-3.5 h-3.5 text-[#155D5F]" />
            Midnight Execution
          </div>
          <p className="text-xs text-dark font-medium leading-relaxed">
            The background cron runs automatically every night at 00:00 UTC to disburse interest for eligible portfolios.
          </p>
        </div>

        <div className="p-4 bg-white border border-border/50 rounded-xl space-y-1">
          <div className="flex items-center gap-2 text-slate/60 text-xs font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Idempotency Guard
          </div>
          <p className="text-xs text-dark font-medium leading-relaxed">
            Every portfolio credit is constrained by unique (portfolio, year, month, day) keys. Triggering manually never double-credits.
          </p>
        </div>

        <div className="p-4 bg-white border border-border/50 rounded-xl space-y-1">
          <div className="flex items-center gap-2 text-slate/60 text-xs font-bold uppercase tracking-wider">
            <Coins className="w-3.5 h-3.5 text-amber-600" />
            Direct Balance Growth
          </div>
          <p className="text-xs text-dark font-medium leading-relaxed">
            Disbursed yield is credited directly to active portfolio balances and logged to user wallet transactions.
          </p>
        </div>
      </div>

      {/* Disbursement Logs Table */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate/70">
              Recent Disbursement Logs ({logs.length})
            </h4>
            <span className="text-[11px] font-medium text-slate/40">
              Showing latest 10 runs
            </span>
          </div>
          <Link
            href="/dashboard/system-config/interest-disbursements"
            className="text-xs font-bold text-[#155D5F] hover:underline flex items-center gap-1.5 transition-all group"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#155D5F]" />
            View All Logs & Download Report
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        <div className="bg-white border border-border/60 rounded-xl overflow-hidden shadow-sm">
          <Table>
            <TableHeader className="bg-surface/50">
              <TableRow className="border-border/40 hover:bg-transparent">
                <TableHead className="text-[10px] font-bold uppercase text-slate/60 h-10">Reference</TableHead>
                <TableHead className="text-[10px] font-bold uppercase text-slate/60 h-10">Portfolio ID</TableHead>
                <TableHead className="text-[10px] font-bold uppercase text-slate/60 h-10">Cycle Date</TableHead>
                <TableHead className="text-[10px] font-bold uppercase text-slate/60 h-10">Rate (% P.A.)</TableHead>
                <TableHead className="text-[10px] font-bold uppercase text-slate/60 h-10">Yield Credited</TableHead>
                <TableHead className="text-[10px] font-bold uppercase text-slate/60 h-10 text-right">Processed At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLogsLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-xs text-slate/50">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#155D5F]" />
                    Loading disbursement logs...
                  </TableCell>
                </TableRow>
              ) : logs.length > 0 ? (
                logs.map((log: any) => (
                  <TableRow key={log.id || log.reference} className="border-border/30 hover:bg-surface/30">
                    <TableCell className="font-mono text-xs font-bold text-dark">
                      {log.reference || log.id}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate/60">
                      {log.portfolioId}
                    </TableCell>
                    <TableCell className="text-xs font-semibold text-slate-700">
                      {log.year}-{String(log.month).padStart(2, "0")}
                      {log.day ? `-${String(log.day).padStart(2, "0")}` : ""}
                    </TableCell>
                    <TableCell className="text-xs font-bold text-primary">
                      {log.annualRatePct}%
                    </TableCell>
                    <TableCell className="text-xs font-bold text-emerald-700">
                      {formatNaira(log.amountKobo)}
                    </TableCell>
                    <TableCell className="text-xs text-slate/50 text-right font-medium">
                      {log.createdAt ? format(new Date(log.createdAt), "dd MMM yyyy, HH:mm") : "-"}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-xs text-slate/50">
                    <Coins className="w-8 h-8 text-slate/20 mx-auto mb-2" />
                    No interest disbursements recorded yet.
                    <p className="text-[11px] text-slate/40 mt-1">
                      Click "Run Disbursement Now" or await the automated midnight cron.
                    </p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Confirmation Modal */}
      {isConfirmOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setIsConfirmOpen(false)}
        >
          <div
            className="bg-white rounded-[24px] w-full max-w-md p-6 shadow-2xl border border-border/50 space-y-4 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-full bg-[#155D5F]/10 text-[#155D5F] flex items-center justify-center mx-auto">
              <Play className="w-5 h-5 fill-current" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold font-outfit text-dark">
                Run Interest Disbursement in Background?
              </h3>
              <p className="text-xs text-slate/60 leading-relaxed max-w-sm mx-auto">
                This will calculate and credit interest for eligible portfolios in the background so you can keep working across the admin panel. You will receive a toast notification once it completes. The action is safe and idempotent.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border/40">
              <Button
                variant="outline"
                type="button"
                onClick={() => setIsConfirmOpen(false)}
                className="rounded-xl text-xs font-bold px-4 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleTrigger}
                className="rounded-xl text-xs font-bold px-5 bg-[#155D5F] hover:bg-[#155D5F]/90 text-white gap-2 cursor-pointer shadow-sm"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Run in Background
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
