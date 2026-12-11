/**
 * Application configuration
 * Central place to manage environment-specific settings
 */

// Environment detection (can be expanded with proper env variables)
const isDevelopment = process.env.NODE_ENV !== 'production';

// API configuration
const config = {
  // API base URLs
  api: {
    baseUrl: 'https://dokirana-api-47864120198.asia-south1.run.app',
    auth: {
      admin: {
        login: '/api/auth/admin/login',
        profile: '/api/admin/profile',
      },
      branch: {
        loginInitiate: '/api/auth/branch/login/initiate',
        loginComplete: '/api/auth/branch/login/complete',
      }
    },
    admin: {
      updateBranchStatus: '/api/admin/branch/{branchId}/status',
    },
    affiliate: {
      products: '/api/affiliate/products',
      uploadUrl: '/api/affiliate/upload-url',
      createProduct: '/api/affiliate/products',
      updateProduct: '/api/affiliate/products/{productId}',
      deleteProduct: '/api/affiliate/products/{productId}',
    },
    stats: {
      deliveredOrders: '/api/stats/orders/delivered',
      activeCustomers: '/api/stats/customers',
      activeBranches: '/api/stats/branches',
    },

    // ── Operator API ──
    operator: {
      apply: '/api/operator/apply',
      uploadDoc: '/api/operator/upload-document',
      sendOtp: '/api/operator/send-otp',
      verifyOtp: '/api/operator/verify-otp',
      authInitiate: '/api/operator/auth/initiate-login',
      authVerify: '/api/operator/auth/verify-login',
      authRefresh: '/api/operator/auth/refresh-token',
      dashboard: '/api/operator/me/dashboard',
      partners: '/api/operator/me/partners',
      linkPartner: '/api/operator/me/link-partner',
      earnings: '/api/operator/me/earnings',
      riders: '/api/operator/me/riders',
      linkRider: '/api/operator/me/riders/link',
      registerRider: '/api/operator/me/riders/register',
      profile: '/api/operator/me/profile',
      activeOrders: '/api/operators-club/dispatch/active-orders',
      assignRider: '/api/operators-club/dispatch/assign-rider',
      subscriptions: '/api/operator/me/subscriptions',
      actionRequiredSubscriptions: '/api/operator/me/subscriptions/action-required',
      startTrial: '/api/operator/me/subscriptions/start-trial',
      affiliates: '/api/operator/me/affiliates',
      affiliatesUpload: '/api/operator/me/affiliates/upload',
    },

    // ── Operators Club Merchant / Partner API ──
    operatorsClubPartner: {
      territory: '/api/operators-club/partner/territory',
      status: '/api/operators-club/partner/status',
      link: '/api/operators-club/partner/link',
      unlink: '/api/operators-club/partner/unlink',
    },

    // ── State Operations Lead (SOL) API ──
    sol: {
      authInitiate: '/api/sol/auth/initiate-login',
      authVerify: '/api/sol/auth/verify-login',
      authRefresh: '/api/sol/auth/refresh-token',
      profile: '/api/sol/me/profile',
      dashboard: '/api/sol/me/dashboard',
      entities: '/api/sol/me/entities',
      lookup: '/api/sol/me/lookup',
      approve: '/api/sol/me/approve',
    },
  },
  
  // Authentication
  auth: {
    // Admin auth
    tokenStorageKey: 'accessToken',
    tokenExpiryKey: 'tokenExpiry',
    adminInfoKey: 'adminData',
    defaultTokenExpiry: 30, // days

    // Operator auth - completely separate keys, zero collision with admin
    operatorTokenKey: 'operatorAccessToken',
    operatorTokenExpiryKey: 'operatorTokenExpiry',
    operatorDataKey: 'operatorData',

    // SOL auth - completely separate keys, zero collision with admin or operator
    solTokenKey: 'solAccessToken',
    solTokenExpiryKey: 'solTokenExpiry',
    solDataKey: 'solData',
  },
  
  // Feature flags
  features: {
    useMockData: false
  }
};

export default config;