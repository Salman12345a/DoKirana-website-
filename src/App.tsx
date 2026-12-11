import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Index from "./pages/Index";
import About from "./pages/About";
import HowItWorksPage from "./pages/HowItWorksPage";
import FAQPage from "./pages/FAQPage";
import ContactPage from "./pages/ContactPage";
import Blog from "./pages/Blog";
import NotFound from "./pages/NotFound";
import BranchPrivacyPolicy from "./pages/BranchPrivacyPolicy";
import BranchTerms from "./pages/BranchTerms";
import CancellationsAndRefunds from "./pages/CancellationsAndRefunds";
import ShippingPolicy from "./pages/ShippingPolicy";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import BranchManagementPage from "./pages/BranchManagementPage";
import InventoryCategoriesScreen from "./pages/InventoryCategoriesScreen";
import ProductsScreen from "./pages/ProductsScreen";
import KiranaCatalogueImportScreen from "./pages/KiranaCatalogueImportScreen";
import CreateAffiliateProduct from "./pages/CreateAffiliateProduct";
import RestaurantManagementPage from "./pages/RestaurantManagementPage";
import RestaurantProductsScreen from "./pages/RestaurantProductsScreen";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import MindDoodlersPrivacyPolicy from "./pages/MindDoodlersPrivacyPolicy";
import CustomerTerms from "./pages/CustomerTerms";
import AuthGuard from "./components/AuthGuard";
import { useEffect } from "react";
import config from "./config/config";

// Operator imports
import OperatorRegister from "./pages/operator/OperatorRegister";
import OperatorApply from "./pages/operator/OperatorApply";
import OperatorLogin from "./pages/operator/OperatorLogin";
import OperatorDashboard from "./pages/operator/OperatorDashboard";
import OperatorPartners from "./pages/operator/OperatorPartners";
import OperatorDispatch from "./pages/operator/OperatorDispatch";
import OperatorRiders from "./pages/operator/OperatorRiders";
import OperatorEarnings from "./pages/operator/OperatorEarnings";
import OperatorProfile from "./pages/operator/OperatorProfile";
import OperatorSettlements from "./pages/operator/OperatorSettlements";
import OperatorAffiliates from "./pages/operator/OperatorAffiliates";
import OperatorGuard from "./components/operator/OperatorGuard";
import OperatorLayout from "./components/operator/OperatorLayout";

// SOL (State Operations Lead) imports
import SolLogin from "./pages/sol/SolLogin";
import SolDashboard from "./pages/sol/SolDashboard";
import SolApprovals from "./pages/sol/SolApprovals";
import SolGuard from "./components/sol/SolGuard";
import SolLayout from "./components/sol/SolLayout";

const queryClient = new QueryClient();

// Helper component to check for existing session and redirect if needed
const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    // Check if we have a valid token when accessing admin routes
    const accessToken = localStorage.getItem(config.auth.tokenStorageKey);
    const tokenExpiry = localStorage.getItem(config.auth.tokenExpiryKey);
    
    if (accessToken && tokenExpiry) {
      const expiryDate = new Date(tokenExpiry);
      // If token is still valid, we're good
      if (expiryDate > new Date()) {
        console.log('Valid admin session found');
        return;
      }
    }
  }, []);
  
  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthGuard>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/about" element={<About />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/faqs" element={<FAQPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/branch/privacy-policy" element={<BranchPrivacyPolicy />} />
            <Route path="/branch/terms" element={<BranchTerms />} />
            <Route path="/cancellations-and-refunds" element={<CancellationsAndRefunds />} />
            <Route path="/shipping-policy" element={<ShippingPolicy />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/minddoodlers/privacy-policy" element={<MindDoodlersPrivacyPolicy />} />
            <Route path="/minddoodlers-privacy-policy" element={<MindDoodlersPrivacyPolicy />} />
            <Route path="/terms" element={<CustomerTerms />} />
            
            {/* Admin Routes */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
            <Route path="/admin/manage-branch" element={<AdminRoute><BranchManagementPage /></AdminRoute>} />
            <Route path="/admin/manage-branch/:branchId/catalogue-import" element={<AdminRoute><KiranaCatalogueImportScreen /></AdminRoute>} />
            <Route path="/admin/manage-branch/:branchId/inventory" element={<AdminRoute><InventoryCategoriesScreen /></AdminRoute>} />
            <Route path="/admin/manage-branch/:branchId/inventory/:categoryId" element={<AdminRoute><ProductsScreen /></AdminRoute>} />
            <Route path="/admin/manage-restaurant" element={<AdminRoute><RestaurantManagementPage /></AdminRoute>} />
            <Route path="/admin/manage-restaurant/:restaurantId/menu" element={<AdminRoute><RestaurantProductsScreen /></AdminRoute>} />
            <Route path="/create-affiliate-product" element={<AdminRoute><CreateAffiliateProduct /></AdminRoute>} />

            {/* Operator Public Routes */}
            <Route path="/operator" element={<Navigate to="/operator/register" replace />} />
            <Route path="/operator/register" element={<OperatorRegister />} />
            <Route path="/operator/apply" element={<OperatorApply />} />
            <Route path="/operator/login" element={<OperatorLogin />} />

            {/* Operator Protected Portal Routes */}
            <Route
              path="/operator/dashboard"
              element={
                <OperatorGuard>
                  <OperatorLayout title="Operator Dashboard" subtitle="Territory performance, partners & earnings overview">
                    <OperatorDashboard />
                  </OperatorLayout>
                </OperatorGuard>
              }
            />
            <Route
              path="/operator/partners"
              element={
                <OperatorGuard>
                  <OperatorLayout title="My Partners" subtitle="Kirana stores & food establishments linked to your territory">
                    <OperatorPartners />
                  </OperatorLayout>
                </OperatorGuard>
              }
            />
            <Route
              path="/operator/dispatch"
              element={
                <OperatorGuard>
                  <OperatorLayout title="Live Dispatch Monitor" subtitle="Real-time order tracking and automated dispatch monitoring">
                    <OperatorDispatch />
                  </OperatorLayout>
                </OperatorGuard>
              }
            />
            <Route
              path="/operator/riders"
              element={
                <OperatorGuard>
                  <OperatorLayout title="Rider Fleet" subtitle="Active delivery personnel registered in your zone">
                    <OperatorRiders />
                  </OperatorLayout>
                </OperatorGuard>
              }
            />
            <Route
              path="/operator/affiliates"
              element={
                <OperatorGuard>
                  <OperatorLayout title="Local Affiliates" subtitle="Manage your 2 pincode-exclusive affiliate banner slots">
                    <OperatorAffiliates />
                  </OperatorLayout>
                </OperatorGuard>
              }
            />
            <Route
              path="/operator/settlements"
              element={
                <OperatorGuard>
                  <OperatorLayout title="Cash & Settlements" subtitle="Rider cash collection, merchant payout batches & daily reconciliation">
                    <OperatorSettlements />
                  </OperatorLayout>
                </OperatorGuard>
              }
            />
            <Route
              path="/operator/earnings"
              element={
                <OperatorGuard>
                  <OperatorLayout title="Earnings & Financial Ledger" subtitle="Territory subscriptions and delivery handling fees">
                    <OperatorEarnings />
                  </OperatorLayout>
                </OperatorGuard>
              }
            />
            <Route
              path="/operator/profile"
              element={
                <OperatorGuard>
                  <OperatorLayout title="Operator Profile" subtitle="Account credentials, assigned territory & payout details">
                    <OperatorProfile />
                  </OperatorLayout>
                </OperatorGuard>
              }
            />

            {/* SOL (State Operations Lead) Routes */}
            <Route path="/sol" element={<Navigate to="/sol/login" replace />} />
            <Route path="/sol/login" element={<SolLogin />} />
            <Route
              path="/sol/dashboard"
              element={
                <SolGuard>
                  <SolLayout title="SOL Dashboard" subtitle="State-level partner & operator approvals">
                    <SolDashboard />
                  </SolLayout>
                </SolGuard>
              }
            />
            <Route
              path="/sol/approvals"
              element={
                <SolGuard>
                  <SolLayout title="State Approvals" subtitle="Approve Kirana stores, Restaurants, and Operators in your state">
                    <SolApprovals />
                  </SolLayout>
                </SolGuard>
              }
            />
            
            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthGuard>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;