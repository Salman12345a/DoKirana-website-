/**
 * Operator Service
 * All API calls for the Operator portal (self-registration, auth, dashboard).
 * Uses operatorAccessToken - never touches the admin accessToken.
 */
import config from "../config/config";

const BASE = config.api.baseUrl;

// ── Token helpers ──
export const getOperatorToken = (): string | null =>
  localStorage.getItem(config.auth.operatorTokenKey);

export const setOperatorSession = (token: string, operatorData: object) => {
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + 7);
  localStorage.setItem(config.auth.operatorTokenKey, token);
  localStorage.setItem(config.auth.operatorTokenExpiryKey, expiry.toString());
  localStorage.setItem(config.auth.operatorDataKey, JSON.stringify(operatorData));
};

export const clearOperatorSession = () => {
  localStorage.removeItem(config.auth.operatorTokenKey);
  localStorage.removeItem(config.auth.operatorTokenExpiryKey);
  localStorage.removeItem(config.auth.operatorDataKey);
};

export const isOperatorSessionValid = (): boolean => {
  const token = getOperatorToken();
  const expiry = localStorage.getItem(config.auth.operatorTokenExpiryKey);
  if (!token) return false;
  if (expiry && new Date(expiry) < new Date()) { clearOperatorSession(); return false; }
  return true;
};

export const getStoredOperatorData = () => {
  const raw = localStorage.getItem(config.auth.operatorDataKey);
  return raw ? JSON.parse(raw) : null;
};

async function apiCall<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getOperatorToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${endpoint}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) {
    const message = data.message || `Request failed: ${res.status}`;
    const isProtectedOperatorRequest = endpoint.startsWith("/api/operator/me/");
    const isInvalidOperatorSession =
      isProtectedOperatorRequest &&
      (res.status === 401 || res.status === 403 || message.toLowerCase().includes("operator not found"));

    if (isInvalidOperatorSession) {
      clearOperatorSession();
      window.location.replace("/operator/login");
    }

    throw new Error(message);
  }
  if (data && typeof data.status === "string" && data.status.toUpperCase() === "SUCCESS") {
    data.status = "success";
  }
  return data;
}

export interface OperatorApplyPayload {
  name: string;
  phone: string;
  email: string;
  panNumber: string;
  panCardUrl: string;
  aadhaarNumber: string;
  aadhaarUrl: string;
  selfieUrl: string;
  pincode: string;
  city: string;
  area: string;
  operatingAddress?: string;
  addressProofUrl?: string;
  bankAccountNumber: string;
  bankIfscCode: string;
  bankProofUrl: string;
  upiId?: string;
}

export const applyAsOperator = (payload: OperatorApplyPayload) =>
  apiCall(config.api.operator.apply, { method: "POST", body: JSON.stringify(payload) });

/**
 * Upload Operator Verification Document to GCP bucket dk-branch-auth / operators/ folder
 */
export const uploadOperatorDocument = async (
  file: File,
  docType: "panCard" | "aadhaar" | "selfie" | "bankProof" | "addressProof" | string,
  phone?: string
): Promise<{ status: string; url: string; key: string; docType: string; message: string }> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("docType", docType);
  if (phone) formData.append("phone", phone);

  const cleanPhone = phone ? phone.replace(/\D/g, "") : "unassigned";
  const endpoint = `${BASE}${config.api.operator.uploadDoc}?docType=${encodeURIComponent(docType)}&phone=${encodeURIComponent(cleanPhone)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `Failed to upload ${docType} to GCP storage`);
  return data;
};

/**
 * Send OTP for registration mobile verification
 */
export const sendOperatorOTP = (phone: string) =>
  apiCall<{ status: string; message: string; sessionId?: string; phone?: string }>(
    config.api.operator.sendOtp,
    { method: "POST", body: JSON.stringify({ phone }) }
  );

/**
 * Verify OTP for registration mobile verification
 */
export const verifyOperatorOTP = (phone: string, otp: string, sessionId?: string) =>
  apiCall<{ status: string; verified: boolean; message: string }>(
    config.api.operator.verifyOtp,
    { method: "POST", body: JSON.stringify({ phone, otp, sessionId }) }
  );

export const initiateLogin = (phone: string) =>
  apiCall<{ status: string; message: string; sessionId?: string; applicationStatus?: string }>(
    config.api.operator.authInitiate, { method: "POST", body: JSON.stringify({ phone }) }
  );

export const verifyLogin = (phone: string, otp: string, sessionId?: string) =>
  apiCall<{ status: string; accessToken: string; operator: OperatorProfile }>(
    config.api.operator.authVerify, { method: "POST", body: JSON.stringify({ phone, otp, sessionId }) }
  );

export interface DashboardData {
  operatorId?: string;
  pincode: string; city: string; area: string;
  partners: { kirana: number; restaurant: number; total: number };
  today: { earnings: number; transactions: number };
  earnings?: {
    totalEarnings: number;
    subscriptionEarnings: number;
    orderEarnings: number;
    ordersDeliveredCount: number;
    walletBalance: number;
  };
  pendingPayout: number; riderCount: number; totalRiderCount?: number;
}
export const getDashboard = () =>
  apiCall<{ status: string; dashboard: DashboardData }>(config.api.operator.dashboard);

export interface Partner {
  _id: string; subscriberType: "kirana_branch" | "restaurant";
  subscriberPhone: string; subscriberId: string; status: string;
  currentPeriodEnd: string; monthlyRate: number;
}
export const getPartners = (params?: { type?: string; status?: string }) => {
  const qs = new URLSearchParams(params as Record<string, string>).toString();
  return apiCall<{ status: string; total: number; partners: Partner[] }>(
    `${config.api.operator.partners}${qs ? "?" + qs : ""}`
  );
};
export const linkPartner = (subscriberPhone: string) =>
  apiCall<{ status: string; message: string; subscription?: Partner }>(
    config.api.operator.linkPartner,
    { method: "POST", body: JSON.stringify({ subscriberPhone }) }
  );

// ── Store Merchant Operators Club Linking APIs ──
export interface TerritoryOperatorResponse {
  status: string;
  operatorAvailable: boolean;
  message?: string;
  storePincode?: string;
  operator?: {
    _id: string;
    operatorId: string;
    name: string;
    phone: string;
    city: string;
    area: string;
    pincode: string;
    activeRiderCount: number;
    activeSubscriberCount: number;
  };
}

export interface StorePartnerStatusResponse {
  status: string;
  store: {
    _id: string;
    name: string;
    type: "kirana_branch" | "restaurant";
    phone: string;
    pincode?: string;
    deliveryMode: string;
  };
  isLinked: boolean;
  subscription?: {
    _id: string;
    status: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    gracePeriodEndDate?: string;
    daysRemaining: number;
  daysUsed?: number;
    isGracePeriod: boolean;
    monthlyRate: number;
  } | null;
  operator?: {
    _id: string;
    operatorId: string;
    name: string;
    phone: string;
    city: string;
    area: string;
    pincode: string;
  } | null;
}

export const getTerritoryOperator = (pincode?: string) => {
  const qs = pincode ? `?pincode=${pincode}` : "";
  return apiCall<TerritoryOperatorResponse>(
    `${(config.api as any).operatorsClubPartner.territory}${qs}`
  );
};

export const getStorePartnerStatus = () => {
  return apiCall<StorePartnerStatusResponse>(
    (config.api as any).operatorsClubPartner.status
  );
};

export const linkStoreToOperator = (operatorId?: string) => {
  return apiCall<{ status: string; message: string; deliveryMode: string }>(
    (config.api as any).operatorsClubPartner.link,
    { method: "POST", body: JSON.stringify({ operatorId }) }
  );
};

export const unlinkStoreFromOperator = () => {
  return apiCall<{ status: string; message: string; deliveryMode: string }>(
    (config.api as any).operatorsClubPartner.unlink,
    { method: "POST" }
  );
};

export interface LedgerEntry {
  _id: string; eventType: string; grossAmount: number;
  operatorEarning: number; platformEarning: number;
  payoutStatus: string; description: string; createdAt: string;
}
export interface EarningsSummary {
  totalEarnings: number;
  subscriptionEarnings: number;
  orderEarnings?: number;
  handlingChargeEarnings: number;
  orderDeliveryCount?: number;
  pendingPayout: number;
  paidOut: number;
}
export const getEarnings = (params?: { page?: number; limit?: number; eventType?: string; payoutStatus?: string }) => {
  const qs = new URLSearchParams(Object.entries(params || {}).filter(([,v])=>v!==undefined).map(([k,v])=>[k,String(v)])).toString();
  return apiCall<{ status: string; total: number; entries: LedgerEntry[]; summary: EarningsSummary }>(
    `${config.api.operator.earnings}${qs ? "?" + qs : ""}`
  );
};

export interface Rider {
  _id: string;
  name: string;
  phone: string | number;
  isAvailable?: boolean;
  availability?: boolean;
  isActivated?: boolean;
  currentOrders?: Array<unknown>;
  vehicleType?: string;
  licenseNumber?: string;
  rcNumber?: string;
  status?: string;
  createdAt?: string;
}

export interface RegisterRiderPayload {
  name: string;
  phone: string;
  age?: number;
  gender?: "male" | "female" | "other";
  licenseNumber: string;
  rcNumber: string;
  documents?: Array<{ type: string; url: string }>;
}

export const getRiders = () =>
  apiCall<{ status: string; riders: Rider[]; total: number }>(config.api.operator.riders);

export const linkRiderByPhone = (phone: string) =>
  apiCall<{ status: string; message: string; rider: Rider }>(config.api.operator.linkRider, {
    method: "POST",
    body: JSON.stringify({ phone }),
  });

export const registerNewRider = (payload: RegisterRiderPayload) =>
  apiCall<{ status: string; message: string; rider: Rider }>(config.api.operator.registerRider, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const removeRiderFromFleet = (riderId: string) =>
  apiCall<{ status: string; message: string }>(`${config.api.operator.riders}/${riderId}`, {
    method: "DELETE",
  });

export interface OperatorProfile {
  _id: string; operatorId?: string; name: string; phone: string; email?: string; pincode: string;
  city: string; area: string; bankAccountNumber?: string; bankIfscCode?: string;
  upiId?: string; activeSubscriberCount: number; lastLoginAt?: string; createdAt: string;
}
export const getProfile = () =>
  apiCall<{ status: string; operator: OperatorProfile }>(config.api.operator.profile);

export interface AssignedRiderInfo {
  _id: string;
  name: string;
  phone: string;
  vehicleType?: string;
  currentOrders?: unknown[];
}

export interface StoreAddress {
  street?: string;
  area?: string;
  city?: string;
  pincode?: string;
  state?: string;
  country?: string;
}

export interface FoodOrder {
  _id: string;
  orderId: string;
  status: string;
  createdAt: string;
  restaurant?: { name: string; address?: string | StoreAddress; phone?: string };
  totalPrice: number;
  deliveryPartner?: AssignedRiderInfo;
  awaitingOperatorRider?: boolean;
}

export interface KiranaOrder {
  _id: string;
  orderId?: string;
  status: string;
  createdAt: string;
  branch?: { name: string; address?: string | StoreAddress; phone?: string };
  totalPrice: number;
  deliveryPartner?: AssignedRiderInfo;
  awaitingOperatorRider?: boolean;
}
export const getActiveOrders = (params?: { date?: string; today?: boolean }) => {
  const qs = new URLSearchParams(
    Object.entries(params || {})
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => [k, String(v)])
  ).toString();
  return apiCall<{ status: string; activeOrders: { foodOrders: FoodOrder[]; kiranaOrders: KiranaOrder[] }; total: number }>(
    `${config.api.operator.activeOrders}${qs ? "?" + qs : ""}`
  );
};
export const assignRider = (payload: { orderId: string; riderId: string; orderType: string }) =>
  apiCall(config.api.operator.assignRider, { method: "POST", body: JSON.stringify(payload) });
export interface SubscriptionLifecycleEvent {
  _id?: string;
  fromStatus?: string;
  toStatus: string;
  action: string;
  reason?: string;
  actorRole: "operator" | "partner" | "system" | "admin";
  transitionAt: string;
}

export interface BillingHistoryRecord {
  _id?: string;
  cycleStartDate: string;
  cycleEndDate: string;
  amountPaid: number;
  paidAt: string;
  note?: string;
}

export interface OperatorSubscription {
  _id: string;
  status: "trial" | "active" | "grace_period" | "suspended" | "cancelled";
  subscriberType: "kirana_branch" | "restaurant";
  subscriberPhone: string;
  subscriberId?: string;
  partnerName?: string;
  partnerAddress?: {
    street?: string;
    area?: string;
    city?: string;
    pincode?: string;
  };
  trialDurationDays?: number;
  trialStartAt?: string;
  trialEndAt?: string;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  renewalDueAt?: string;
  gracePeriodEndDate?: string;
  daysRemaining: number;
  actionRequired: boolean;
  actionPrompt: string;
  monthlyRate: number;
  lifecycleEvents?: SubscriptionLifecycleEvent[];
  billingHistory?: BillingHistoryRecord[];
  createdAt?: string;
  updatedAt?: string;
}

export const getOperatorSubscriptions = (params?: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  const qs = new URLSearchParams(
    Object.entries(params || {})
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => [k, String(v)])
  ).toString();
  return apiCall<{
    status: string;
    total: number;
    page: number;
    limit: number;
    subscriptions: OperatorSubscription[];
  }>(`${config.api.operator.subscriptions}${qs ? "?" + qs : ""}`);
};

export const getActionRequiredSubscriptions = () =>
  apiCall<{
    status: string;
    total: number;
    subscriptions: OperatorSubscription[];
  }>(config.api.operator.actionRequiredSubscriptions);

export const getSubscriptionDetails = (subscriptionId: string) =>
  apiCall<{ status: string; subscription: OperatorSubscription }>(
    `${config.api.operator.subscriptions}/${subscriptionId}`
  );

export const startFreeTrial = (payload: {
  subscriberPhone: string;
  trialDays: number;
}) =>
  apiCall<{
    status: string;
    message: string;
    subscription: OperatorSubscription;
  }>(config.api.operator.startTrial, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const activatePartnerSubscription = (
  subscriptionId: string,
  payload?: { paymentNote?: string }
) =>
  apiCall<{
    status: string;
    message: string;
    subscription: OperatorSubscription;
  }>(`${config.api.operator.subscriptions}/${subscriptionId}/activate`, {
    method: "POST",
    body: JSON.stringify(payload || {}),
  });

export const renewPartnerSubscription = (
  subscriptionId: string,
  payload?: { paymentNote?: string }
) =>
  apiCall<{
    status: string;
    message: string;
    subscription: OperatorSubscription;
  }>(`${config.api.operator.subscriptions}/${subscriptionId}/renew`, {
    method: "POST",
    body: JSON.stringify(payload || {}),
  });

// ── Operator Local Affiliates (2 reserved slides per pincode) ──

export interface OperatorAffiliateSlide {
  _id: string;
  name: string;
  imageUrl: string;
  affiliateLink: string;
  ownerType: "operator" | "platform";
  pincode: string;
  displayOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface OperatorAffiliatesResponse {
  status: string;
  data: {
    pincode: string;
    city: string;
    area: string;
    maxSlots: number;
    totalCount: number;
    activeCount: number;
    platformDefaultSlides: number;
    slides: OperatorAffiliateSlide[];
  };
}

export const getOperatorAffiliates = () =>
  apiCall<OperatorAffiliatesResponse>(config.api.operator.affiliates);

export const uploadOperatorAffiliateBanner = async (
  file: File
): Promise<{ status: string; data: { imageUrl: string; key: string } }> => {
  const token = getOperatorToken();
  const formData = new FormData();
  formData.append("banner", file);

  const res = await fetch(`${BASE}${config.api.operator.affiliatesUpload}`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      clearOperatorSession();
      window.location.replace("/operator/login");
    }
    throw new Error(data.message || `Banner upload failed: ${res.status}`);
  }
  return data;
};

export const createOperatorAffiliate = (payload: {
  name: string;
  imageUrl: string;
  affiliateLink: string;
  displayOrder?: number;
  isActive?: boolean;
}) =>
  apiCall<{ status: string; message: string; data: OperatorAffiliateSlide }>(
    config.api.operator.affiliates,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );

export const updateOperatorAffiliate = (
  affiliateId: string,
  payload: {
    name?: string;
    imageUrl?: string;
    affiliateLink?: string;
    displayOrder?: number;
    isActive?: boolean;
  }
) =>
  apiCall<{ status: string; message: string; data: OperatorAffiliateSlide }>(
    `${config.api.operator.affiliates}/${affiliateId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );

export const deleteOperatorAffiliate = (affiliateId: string) =>
  apiCall<{ status: string; message: string }>(
    `${config.api.operator.affiliates}/${affiliateId}`,
    {
      method: "DELETE",
    }
  );
