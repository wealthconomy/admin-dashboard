import { apiSlice } from "../apiSlice";

export type PaymentProvider = "MANUAL" | "PAGA" | "PAYSTACK";
export type DepositPurpose = "WALLET_TOPUP" | "ORDER" | "WITHDRAWAL" | "REFUND" | "OTHER";
export type DepositStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
export type WithdrawalStatus =
  | "PENDING"
  | "PROCESSING"
  | "PAID"
  | "REJECTED"
  | "FAILED"
  | "CANCELLED";

export interface PaymentUserSummary {
  id?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phone?: string;
  phoneNumber?: string;
  imageUrl?: string;
  avatarUrl?: string;
  avatar?: string;
}

export interface PaymentWalletSummary {
  id?: string;
  balance?: string | number;
  balanceKobo?: string | number;
  availableBalance?: string | number;
  heldBalance?: string | number;
  currency?: string;
}

export interface PayoutAccountSummary {
  id?: string;
  bankName?: string;
  bankCode?: string;
  accountNumber?: string;
  accountName?: string;
}

export interface PortfolioSummary {
  id?: string;
  name?: string;
  title?: string;
  type?: string;
  planType?: string;
  balance?: string | number;
  balanceKobo?: string | number;
}

export interface AdminDepositItem {
  id: string;
  userId?: string;
  walletId?: string;
  amount?: string | number;
  amountKobo?: string | number;
  provider?: PaymentProvider | string;
  purpose?: DepositPurpose | string;
  status?: DepositStatus | string;
  providerRef?: string | null;
  reference?: string | null;
  idempotencyKey?: string | null;
  channel?: string | null;
  note?: string | null;
  adminNote?: string | null;
  receiptUrl?: string | null;
  metadata?: Record<string, any> | null;
  paidAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  user?: PaymentUserSummary | null;
  wallet?: PaymentWalletSummary | null;
  [key: string]: any;
}

export interface AdminWithdrawalItem {
  id: string;
  userId?: string;
  walletId?: string | null;
  portfolioId?: string | null;
  payoutAccountId?: string | null;
  amount?: string | number;
  amountKobo?: string | number;
  fee?: string | number;
  feeKobo?: string | number;
  netAmount?: string | number;
  netAmountKobo?: string | number;
  provider?: PaymentProvider | string;
  status?: WithdrawalStatus | string;
  providerRef?: string | null;
  reference?: string | null;
  reason?: string | null;
  rejectionReason?: string | null;
  adminNote?: string | null;
  note?: string | null;
  bankName?: string | null;
  accountNumber?: string | null;
  accountName?: string | null;
  metadata?: Record<string, any> | null;
  paidAt?: string | null;
  rejectedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  user?: PaymentUserSummary | null;
  wallet?: PaymentWalletSummary | null;
  payoutAccount?: PayoutAccountSummary | null;
  portfolio?: PortfolioSummary | null;
  [key: string]: any;
}

export interface ManualDepositRequest {
  userId: string;
  amountKobo: string;
  reference?: string;
  note?: string;
  receiptUrl?: string;
}

export interface GetDepositsParams {
  provider?: string;
  purpose?: string;
  status?: string;
  userId?: string;
  q?: string;
  period?: string;
  from?: string;
  to?: string;
  populate?: string;
  page?: number;
  limit?: number;
  after?: string;
  before?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

export interface GetWithdrawalsParams {
  status?: string;
  provider?: string;
  userId?: string;
  portfolioId?: string;
  walletId?: string;
  q?: string;
  period?: string;
  from?: string;
  to?: string;
  populate?: string;
  page?: number;
  limit?: number;
  after?: string;
  before?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

export interface MarkWithdrawalPaidRequest {
  id: string;
  providerRef?: string;
  adminNote?: string;
}

export interface RejectWithdrawalRequest {
  id: string;
  reason: string;
  adminNote?: string;
}

function buildSearchParams(params?: Record<string, any>): string {
  const searchParams = new URLSearchParams();
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        searchParams.append(key, String(value));
      }
    });
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const paymentsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Manual Deposit (Credit User Wallet)
    createManualDeposit: builder.mutation<any, ManualDepositRequest>({
      query: ({ userId, amountKobo, reference, note, receiptUrl }) => {
        const body: Record<string, string> = { amountKobo };
        if (reference && reference.trim()) body.reference = reference.trim();
        if (note && note.trim()) body.note = note.trim();
        if (receiptUrl && receiptUrl.trim()) body.receiptUrl = receiptUrl.trim();
        return {
          url: `/admin/users/${userId}/manual-deposit`,
          method: "POST",
          body,
        };
      },
      invalidatesTags: (_result, _error, { userId }) => [
        "Deposits",
        "Transactions",
        "Users",
        { type: "Users", id: userId },
        "Dashboard",
      ],
    }),

    // Deposits List
    getAdminDeposits: builder.query<any, GetDepositsParams | void>({
      query: (params) => {
        const qs = buildSearchParams({
          populate: "user,wallet",
          ...(params || {}),
        });
        return `/admin/deposits${qs}`;
      },
      providesTags: ["Deposits"],
    }),

    // Withdrawals List
    getAdminWithdrawals: builder.query<any, GetWithdrawalsParams | void>({
      query: (params) => {
        const qs = buildSearchParams({
          populate: "user,payoutAccount,portfolio",
          ...(params || {}),
        });
        return `/admin/withdrawals${qs}`;
      },
      providesTags: ["Withdrawals"],
    }),

    // Single Withdrawal Detail
    getAdminWithdrawalById: builder.query<any, string>({
      query: (id) =>
        `/admin/withdrawals/${id}?populate=user,payoutAccount,portfolio`,
      providesTags: (_result, _error, id) => [{ type: "Withdrawals", id }],
    }),

    // Mark Withdrawal as Paid
    markWithdrawalPaid: builder.mutation<any, MarkWithdrawalPaidRequest>({
      query: ({ id, providerRef, adminNote }) => {
        const body: Record<string, string> = {};
        if (providerRef && providerRef.trim()) {
          body.providerRef = providerRef.trim();
        }
        if (adminNote && adminNote.trim()) {
          body.adminNote = adminNote.trim();
        }
        return {
          url: `/admin/withdrawals/${id}/mark-paid`,
          method: "POST",
          body,
        };
      },
      invalidatesTags: (_result, _error, { id }) => [
        "Withdrawals",
        { type: "Withdrawals", id },
        "Transactions",
        "Users",
        "Portfolio",
        "Dashboard",
      ],
    }),

    // Reject Withdrawal (Release Hold / Refund)
    rejectWithdrawal: builder.mutation<any, RejectWithdrawalRequest>({
      query: ({ id, reason, adminNote }) => {
        const body: Record<string, string> = {
          reason: reason.trim(),
        };
        if (adminNote && adminNote.trim()) {
          body.adminNote = adminNote.trim();
        }
        return {
          url: `/admin/withdrawals/${id}/reject`,
          method: "POST",
          body,
        };
      },
      invalidatesTags: (_result, _error, { id }) => [
        "Withdrawals",
        { type: "Withdrawals", id },
        "Transactions",
        "Users",
        "Portfolio",
        "Dashboard",
      ],
    }),
  }),
  overrideExisting: true,
});

export const {
  useCreateManualDepositMutation,
  useGetAdminDepositsQuery,
  useGetAdminWithdrawalsQuery,
  useGetAdminWithdrawalByIdQuery,
  useMarkWithdrawalPaidMutation,
  useRejectWithdrawalMutation,
} = paymentsApi;
