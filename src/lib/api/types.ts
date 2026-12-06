export type SessionResponse = {
  guest: boolean;
  authenticated?: boolean;
  accountId?: string | null;
  provider?: "KAKAO" | "NAVER" | null;
};

export type ApiFieldError = {
  field: string;
  reason: string;
};

export type ApiErrorResponse = {
  error: {
    code: string;
    message: string;
    fieldErrors: ApiFieldError[];
    requestId: string;
    nextAvailableAt?: string | null;
  };
};
