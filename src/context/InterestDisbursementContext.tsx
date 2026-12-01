"use client";

import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTriggerManualInterestDisbursementMutation } from "@/lib/redux/features/adminApi";

export interface DisbursementRunResult {
  status: "success" | "error";
  message: string;
  finishedAt: number;
}

interface InterestDisbursementContextType {
  isDisbursing: boolean;
  startedAt: number | null;
  lastResult: DisbursementRunResult | null;
  startBackgroundDisbursement: () => void;
}

const InterestDisbursementContext = createContext<
  InterestDisbursementContextType | undefined
>(undefined);

export function InterestDisbursementProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [triggerDisbursement] = useTriggerManualInterestDisbursementMutation();
  const [isDisbursing, setIsDisbursing] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [lastResult, setLastResult] = useState<DisbursementRunResult | null>(null);
  const inFlightRef = useRef(false);

  const startBackgroundDisbursement = useCallback(() => {
    if (inFlightRef.current) {
      toast.info("Interest disbursement is already running in the background.", {
        description: "You'll be notified as soon as the current run finishes.",
      });
      return;
    }

    inFlightRef.current = true;
    setIsDisbursing(true);
    setStartedAt(Date.now());

    toast.info("Interest disbursement started in the background", {
      description:
        "You can continue working on the admin panel. We'll notify you once it finishes.",
      duration: 5000,
    });

    triggerDisbursement()
      .unwrap()
      .then((res) => {
        const message =
          res?.data?.message ||
          res?.message ||
          "Interest disbursement completed! Eligible portfolio balances have been updated.";
        setLastResult({
          status: "success",
          message,
          finishedAt: Date.now(),
        });
        toast.success("Interest disbursement completed", {
          description: message,
          duration: 8000,
          action: {
            label: "View Logs",
            onClick: () =>
              router.push("/dashboard/system-config/interest-disbursements"),
          },
        });
      })
      .catch((err: any) => {
        const isTimeout =
          err?.status === 504 ||
          err?.status === "TIMEOUT_ERROR" ||
          err?.status === "FETCH_ERROR";
        const message = isTimeout
          ? "The server is taking longer than expected, so the connection timed out. The disbursement may still be completing on the server — check Disbursement Logs shortly."
          : err?.data?.message ||
            err?.message ||
            "Failed to complete interest disbursement.";

        setLastResult({
          status: "error",
          message,
          finishedAt: Date.now(),
        });

        if (isTimeout) {
          toast.warning("Disbursement still processing on server", {
            description: message,
            duration: 10000,
            action: {
              label: "View Logs",
              onClick: () =>
                router.push("/dashboard/system-config/interest-disbursements"),
            },
          });
        } else {
          toast.error("Interest disbursement failed", {
            description: message,
            duration: 8000,
          });
        }
      })
      .finally(() => {
        inFlightRef.current = false;
        setIsDisbursing(false);
        setStartedAt(null);
      });
  }, [triggerDisbursement, router]);

  return (
    <InterestDisbursementContext.Provider
      value={{
        isDisbursing,
        startedAt,
        lastResult,
        startBackgroundDisbursement,
      }}
    >
      {children}
    </InterestDisbursementContext.Provider>
  );
}

export function useInterestDisbursement() {
  const ctx = useContext(InterestDisbursementContext);
  if (!ctx) {
    throw new Error(
      "useInterestDisbursement must be used within an InterestDisbursementProvider"
    );
  }
  return ctx;
}
