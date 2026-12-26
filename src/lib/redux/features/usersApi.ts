import { apiSlice } from "../apiSlice";

export type KycTierStatus = "NOT_STARTED" | "PENDING" | "VERIFIED" | "REJECTED";
export type KycDocReviewType =
  | "ID"
  | "NIN"
  | "PASSPORT"
  | "DRIVERS_LICENSE"
  | "VOTERS_CARD"
  | "FACE"
  | "BVN"
  | "UTILITY";

export interface GetKycProfilesParams {
  page?: number;
  limit?: number;
  q?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  period?: string;
  from?: string;
  to?: string;
  tier1Status?: KycTierStatus | string;
  tier2Status?: KycTierStatus | string;
  tier3Status?: KycTierStatus | string;
  kycStatus?: KycTierStatus | string;
  kycLevel?: number | string;
  populate?: string;
}

export interface UpdateKycTierPayload {
  id: string;
  status?: "VERIFIED" | "REJECTED" | "PENDING" | string;
  tier?: 1 | 2 | 3;
  reason?: string;
  kycLevel?: number;
  level?: number;
}

export const usersApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getUsers: builder.query({
      query: (params) => {
        // Construct query string dynamically
        const searchParams = new URLSearchParams();
        if (params) {
          Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== "") {
              searchParams.append(key, value as string);
            }
          });
        }
        const queryString = searchParams.toString();
        return {
          url: `/admin/users${queryString ? `?${queryString}` : ""}`,
        };
      },
      providesTags: ["Users"],
    }),
    getUserDetails: builder.query({
      query: (id: string) => `/admin/users/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Users", id }],
    }),
    getUserCredentials: builder.query({
      query: (id: string) => `/admin/users/${id}/credentials`,
      providesTags: (_result, _error, id) => [{ type: "Kyc", id }],
    }),
    // 3-Tier KYC Management Endpoints
    getKycProfiles: builder.query<any, GetKycProfilesParams | void>({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params) {
          Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== "") {
              searchParams.append(key, String(value));
            }
          });
        }
        if (!searchParams.has("populate")) {
          searchParams.append("populate", "user");
        }
        const queryString = searchParams.toString();
        return `/admin/kyc${queryString ? `?${queryString}` : ""}`;
      },
      providesTags: ["Kyc"],
    }),
    getUserKycDetail: builder.query<any, string>({
      query: (id: string) => `/admin/kyc/users/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Kyc", id }],
    }),
    suspendUser: builder.mutation({
      query: ({ id, durationDays, reason }) => ({
        url: `/admin/users/${id}/suspend`,
        method: "POST",
        body: { durationDays, reason },
      }),
      invalidatesTags: ["Users"],
    }),
    unsuspendUser: builder.mutation({
      query: (id: string) => ({
        url: `/admin/users/${id}/unsuspend`,
        method: "POST",
      }),
      invalidatesTags: ["Users"],
    }),
    blockUser: builder.mutation({
      query: ({ id, reason }) => ({
        url: `/admin/users/${id}/block`,
        method: "POST",
        body: { reason },
      }),
      invalidatesTags: ["Users"],
    }),
    unblockUser: builder.mutation({
      query: (id: string) => ({
        url: `/admin/users/${id}/unblock`,
        method: "POST",
      }),
      invalidatesTags: ["Users"],
    }),
    deleteUser: builder.mutation({
      query: (id: string) => ({
        url: `/admin/users/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Users"],
    }),
    downloadUsersReport: builder.query({
      query: () => ({
        url: "/admin/users/download-report",
        responseHandler: (response) => response.blob(), // For downloading CSVs
      }),
    }),
    // KYC Action Endpoints
    reviewKycDocuments: builder.mutation<
      any,
      {
        id: string;
        documents: Array<{
          type: KycDocReviewType | string;
          status: "Approved" | "Rejected" | "Pending";
          reason?: string;
        }>;
      }
    >({
      query: ({ id, documents }) => ({
        url: `/admin/kyc/users/${id}/credentials/review`,
        method: "POST",
        body: { documents },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Users", id },
        { type: "Kyc", id },
        "Kyc",
        "Users",
      ],
    }),
    updateOverallKycStatus: builder.mutation<any, UpdateKycTierPayload>({
      query: ({ id, ...body }) => ({
        url: `/admin/kyc/users/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Users", id },
        { type: "Kyc", id },
        "Kyc",
        "Users",
      ],
    }),
    // Legacy aliases
    approveKycDoc: builder.mutation({
      query: ({ id, documentType, reason }) => ({
        url: `/admin/kyc/users/${id}/credentials/review`,
        method: "POST",
        body: { documents: [{ type: documentType, status: "Approved", reason: reason || "Document verified successfully" }] },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Users", id }, { type: "Kyc", id }, "Kyc", "Users"],
    }),
    rejectKycDoc: builder.mutation({
      query: ({ id, documentType, reason }) => ({
        url: `/admin/kyc/users/${id}/credentials/review`,
        method: "POST",
        body: { documents: [{ type: documentType, status: "Rejected", reason: reason || "Document rejected" }] },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Users", id }, { type: "Kyc", id }, "Kyc", "Users"],
    }),
    resetKycDoc: builder.mutation({
      query: ({ id, documentType, reason }) => ({
        url: `/admin/kyc/users/${id}/credentials/review`,
        method: "POST",
        body: { documents: [{ type: documentType, status: "Pending", reason: reason || "Reset" }] },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Users", id }, { type: "Kyc", id }, "Kyc", "Users"],
    }),
    updateKycLevel: builder.mutation<any, UpdateKycTierPayload>({
      query: ({ id, ...body }) => ({
        url: `/admin/kyc/users/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Users", id }, { type: "Kyc", id }, "Kyc", "Users"],
    }),
    // Transactions
    getUserTransactions: builder.query({
      query: ({ id, ...params }: { id: string, [key: string]: any }) => {
        const searchParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== "") {
            searchParams.append(key, value as string);
          }
        });
        const queryString = searchParams.toString();
        return `/admin/users/${id}/transactions${queryString ? `?${queryString}` : ""}`;
      },
      providesTags: ["Transactions"],
    }),
    getTransactions: builder.query<any, { after?: string; before?: string; limit?: number; page?: number; search?: string; q?: string; status?: string; [key: string]: any } | void>({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params) {
          Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== "") {
              searchParams.append(key, String(value));
            }
          });
        }
        const queryString = searchParams.toString();
        return `/admin/transactions${queryString ? `?${queryString}` : ""}`;
      },
      providesTags: ["Transactions"],
    }),
    getTransactionDetails: builder.query({
      query: (id: string) => `/admin/transactions/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Transactions", id }],
    }),
    rollbackTransaction: builder.mutation({
      query: (id: string) => ({
        url: `/admin/transactions/${id}/rollback`,
        method: "POST",
      }),
      invalidatesTags: ["Transactions"],
    }),
    // User Activities
    getActivities: builder.query<any, { after?: string; before?: string; limit?: number; page?: number; q?: string; type?: string; period?: string; [key: string]: any } | void>({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params) {
          Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== "") {
              if (Array.isArray(value)) {
                searchParams.append(key, value.join(","));
              } else {
                searchParams.append(key, String(value));
              }
            }
          });
        }
        if (!searchParams.has("populate")) {
          searchParams.append("populate", "user");
        }
        const queryString = searchParams.toString();
        return `/admin/user-activities${queryString ? `?${queryString}` : ""}`;
      },
      providesTags: ["Activities"],
    }),
    searchActivities: builder.query({
      query: (params: { userId?: string; q?: string; type?: string; period?: string }) => {
        const searchParams = new URLSearchParams();
        if (params.userId) searchParams.append("userId", params.userId);
        if (params.q) searchParams.append("q", params.q);
        if (params.type) searchParams.append("type", params.type);
        if (params.period) searchParams.append("period", params.period);
        if (!searchParams.has("populate")) {
          searchParams.append("populate", "user");
        }
        const queryString = searchParams.toString();
        return `/admin/user-activities${queryString ? `?${queryString}` : ""}`;
      },
      providesTags: ["Activities"],
    }),
    getActivityDetails: builder.query({
      query: (id: string) => `/admin/user-activities/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Activities", id }],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetUsersQuery,
  useGetUserDetailsQuery,
  useGetUserCredentialsQuery,
  useGetKycProfilesQuery,
  useGetUserKycDetailQuery,
  useSuspendUserMutation,
  useUnsuspendUserMutation,
  useBlockUserMutation,
  useUnblockUserMutation,
  useDeleteUserMutation,
  useDownloadUsersReportQuery,
  useLazyDownloadUsersReportQuery,
  useApproveKycDocMutation,
  useRejectKycDocMutation,
  useResetKycDocMutation,
  useUpdateKycLevelMutation,
  useReviewKycDocumentsMutation,
  useUpdateOverallKycStatusMutation,
  useGetTransactionsQuery,
  useGetTransactionDetailsQuery,
  useRollbackTransactionMutation,
  useGetActivitiesQuery,
  useSearchActivitiesQuery,
  useGetActivityDetailsQuery,
  useGetUserTransactionsQuery,
} = usersApi;
