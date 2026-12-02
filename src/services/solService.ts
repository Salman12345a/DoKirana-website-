/**
 * SOL (State Operations Lead) Service
 * All API calls for the /sol/* portal.
 * Uses solAccessToken — completely isolated from admin and operator tokens.
 */
import config from "../config/config";

const BASE = config.api.baseUrl;

export interface SolProfile {
  _id: string;
  solId?: string;
  name: string;
  phone: string;
  email?: string;
  state: string;
  status: string;
  lastLoginAt?: string;
  createdAt?: string;
}

export type SolEntityType = "kirana" | "restaurant" | "operator";

export interface SolEntityItem {
  _id: string;
  entityType: SolEntityType;
  operatorId?: string;
  name: string;
  phone: string;
  ownerName?: string;
  email?: string | null;
  restaurantType?: string;
  cuisineTypes?: string[];
  address?: {
    street?: string;
    area?: string;
    city?: string;
    pincode?: string;
  } | null;
  pincode?: string | null;
  city?: string | null;
  area?: string | null;
  operatingAddress?: string | null;
  status: string;
  fssaiVerified?: boolean;
  isLive?: boolean;
  approvedBySol?: string | null;
  approvedBySolAt?: string | null;
  createdAt?: string;
}

export interface SolDashboardData {
  sol: {
    _id: string;
    solId?: string;
    name: string;
    phone: string;
    state: string;
  };
  operatorsApprovedByMe: number;
  counts: {
    kirana: { pending: number; approved: number; total: number };
    restaurant: { pending: number; approved: number; total: number };
    operator: { pending: number; active: number; total: number };
  };
  recentApprovedOperators: Array<{
    _id: string;
    operatorId?: string;
    name: string;
    phone: string;
    city?: string;
    area?: string;
    pincode: string;
    status: string;
    approvedBySolAt?: string;
  }>;
}

// ── Token helpers ──
export const getSolToken = (): string | null =>
  localStorage.getItem(config.auth.solTokenKey);

export const setSolSession = (token: string, solData: SolProfile) => {
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + 7);
  localStorage.setItem(config.auth.solTokenKey, token);
  localStorage.setItem(config.auth.solTokenExpiryKey, expiry.toString());
  localStorage.setItem(config.auth.solDataKey, JSON.stringify(solData));
};

export const clearSolSession = () => {
  localStorage.removeItem(config.auth.solTokenKey);
  localStorage.removeItem(config.auth.solTokenExpiryKey);
  localStorage.removeItem(config.auth.solDataKey);
};

export const isSolSessionValid = (): boolean => {
  const token = getSolToken();
  const expiry = localStorage.getItem(config.auth.solTokenExpiryKey);
  if (!token) return false;
  if (expiry && new Date(expiry) < new Date()) {
    clearSolSession();
    return false;
  }
  return true;
};

export const getStoredSolData = (): SolProfile | null => {
  const raw = localStorage.getItem(config.auth.solDataKey);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const AUTH_FAILURE_CODES = new Set([
  "TOKEN_REQUIRED",
  "INVALID_TOKEN_FORMAT",
  "UNAUTHORIZED_ROLE",
  "SOL_NOT_FOUND",
  "SOL_NOT_ACTIVE",
  "TOKEN_EXPIRED",
  "INVALID_TOKEN",
]);

async function solApiCall<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getSolToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${endpoint}`, { ...options, headers });
  const data = await res.json();

  if (!res.ok) {
    const message = data.message || `Request failed: ${res.status}`;
    const code = data.code || "";
    const isProtectedSolRequest = endpoint.startsWith("/api/sol/me");

    if (
      isProtectedSolRequest &&
      (res.status === 401 || AUTH_FAILURE_CODES.has(code))
    ) {
      clearSolSession();
      window.location.replace("/sol/login");
    }

    const err = new Error(message) as Error & { code?: string; status?: number };
    err.code = code;
    err.status = res.status;
    throw err;
  }

  return data;
}

// ── Auth ──
export const initiateSolLogin = (phone: string) =>
  solApiCall<{ status: string; message: string; sessionId?: string; phone?: string }>(
    config.api.sol.authInitiate,
    { method: "POST", body: JSON.stringify({ phone }) }
  );

export const verifySolLogin = (phone: string, otp: string, sessionId?: string) =>
  solApiCall<{
    status: string;
    accessToken: string;
    refreshToken: string;
    sol: SolProfile;
  }>(config.api.sol.authVerify, {
    method: "POST",
    body: JSON.stringify({ phone, otp, sessionId }),
  });

// ── Portal ──
export const getSolProfile = () =>
  solApiCall<{ status: string; sol: SolProfile }>(config.api.sol.profile);

export const getSolDashboard = () =>
  solApiCall<{ status: string; dashboard: SolDashboardData }>(
    config.api.sol.dashboard
  );

export const listSolEntities = (params: {
  type: SolEntityType;
  status?: string;
  search?: string;
  onlyMine?: boolean;
  page?: number;
  limit?: number;
}) => {
  const qs = new URLSearchParams();
  qs.set("type", params.type);
  if (params.status) qs.set("status", params.status);
  if (params.search) qs.set("search", params.search);
  if (params.onlyMine) qs.set("onlyMine", "true");
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));

  return solApiCall<{
    status: string;
    state: string;
    type: SolEntityType;
    total: number;
    page: number;
    limit: number;
    items: SolEntityItem[];
  }>(`${config.api.sol.entities}?${qs.toString()}`);
};

export const lookupSolEntityByPhone = (type: SolEntityType, phone: string) => {
  const qs = new URLSearchParams({ type, phone });
  return solApiCall<{ status: string; item: SolEntityItem }>(
    `${config.api.sol.lookup}?${qs.toString()}`
  );
};

export const approveSolEntity = (payload: {
  type: SolEntityType;
  phone?: string;
  id?: string;
}) =>
  solApiCall<{
    status: string;
    alreadyApproved: boolean;
    message: string;
    item: SolEntityItem;
    operatorsApprovedByMe: number;
  }>(config.api.sol.approve, {
    method: "POST",
    body: JSON.stringify(payload),
  });
