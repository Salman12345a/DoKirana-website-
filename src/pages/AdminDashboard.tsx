import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, ExternalLink, UtensilsCrossed, Store, Layers, Sparkles } from 'lucide-react';
import affiliateService, { AffiliateProduct } from '../services/affiliateService';
import restaurantMenuService from '../services/restaurantMenuService';
import EditAffiliateProductModal from '../components/EditAffiliateProductModal';
import ConfirmDialog from '../components/ConfirmDialog';
import MasterCatalogueManager from '../components/admin/MasterCatalogueManager';
import config from '../config/config';
import { fetchDeliveredOrders, fetchActiveCustomers, fetchActiveBranches } from '../services/statsService';

const MOCK_ADMIN_DATA = {
  _id: '6737ab0a645a90de3fbb1a',
  name: 'Syed Salman',
  email: 'syedsalman186org@gmail.com',
  role: 'Admin'
};

const USE_MOCK_DATA = config.features.useMockData;

interface AdminData {
  _id: string;
  name: string;
  email: string;
  role: string;
}

const AdminDashboard = () => {
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentView, setCurrentView] = useState<'dashboard' | 'masterCatalogue' | 'affiliatesDashboard' | 'inactiveAffiliateProducts'>('dashboard');

  // Branch verification states
  const [branchId, setBranchId] = useState('');
  const [isVerifyingBranch, setIsVerifyingBranch] = useState(false);
  const [branchVerificationError, setBranchVerificationError] = useState('');

  // Restaurant verification states (DK Eats)
  const [restaurantId, setRestaurantId] = useState('');
  const [isVerifyingRestaurant, setIsVerifyingRestaurant] = useState(false);
  const [restaurantVerificationError, setRestaurantVerificationError] = useState('');

  // Affiliate products state
  const [activeAffiliateProducts, setActiveAffiliateProducts] = useState<AffiliateProduct[]>([]);
  const [inactiveAffiliateProducts, setInactiveAffiliateProducts] = useState<AffiliateProduct[]>([]);
  const [isLoadingAffiliateProducts, setIsLoadingAffiliateProducts] = useState(false);
  const [affiliateProductsError, setAffiliateProductsError] = useState('');

  // Edit modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<AffiliateProduct | null>(null);

  // Delete confirmation state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<AffiliateProduct | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Quick Stats state
  const [deliveredOrders, setDeliveredOrders] = useState<number>(0);
  const [activeCustomers, setActiveCustomers] = useState<number>(0);
  const [activeBranches, setActiveBranches] = useState<number>(0);
  const [statsLoading, setStatsLoading] = useState<boolean>(true);
  const [statsError, setStatsError] = useState<string>('');

  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = () => {
      const accessToken = localStorage.getItem(config.auth.tokenStorageKey);
      const tokenExpiry = localStorage.getItem(config.auth.tokenExpiryKey);

      if (!accessToken || !tokenExpiry) {
        navigate('/admin/login');
        return;
      }

      const expiryDate = new Date(tokenExpiry);
      if (expiryDate <= new Date()) {
        navigate('/admin/login');
        return;
      }

      fetchAdminData();
      fetchStats();
    };

    checkAuth();
  }, [navigate]);

  const fetchAdminData = async () => {
    setIsLoading(true);
    setError('');
    try {
      const storedAdminData = localStorage.getItem(config.auth.adminInfoKey);
      if (storedAdminData) {
        setAdminData(JSON.parse(storedAdminData));
      } else {
        const adminToken = localStorage.getItem(config.auth.tokenStorageKey);
        const response = await fetch(`${config.api.baseUrl}${config.api.auth.admin.profile}`, {
          headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        if (!response.ok) throw new Error('Failed to fetch admin data');
        const data = await response.json();
        setAdminData(data.data.admin);
        localStorage.setItem(config.auth.adminInfoKey, JSON.stringify(data.data.admin));
      }
    } catch (err) {
      console.error('Error fetching admin data:', err);
      if (USE_MOCK_DATA) {
        setAdminData(MOCK_ADMIN_DATA);
      } else {
        setError('Failed to load admin data. Please try logging in again.');
        handleLogout();
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStats = async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const [orders, customers, branches] = await Promise.all([
        fetchDeliveredOrders(),
        fetchActiveCustomers(),
        fetchActiveBranches()
      ]);
      setDeliveredOrders(orders);
      setActiveCustomers(customers);
      setActiveBranches(branches);
    } catch (err) {
      console.error('Error fetching stats:', err);
      if (!USE_MOCK_DATA) setStatsError('Could not load stats.');
    } finally {
      setStatsLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(config.auth.tokenStorageKey);
    localStorage.removeItem(config.auth.tokenExpiryKey);
    localStorage.removeItem(config.auth.adminInfoKey);
    navigate('/admin/login');
  };

  const handleVerifyAndManageBranch = async () => {
    if (!branchId) {
      setBranchVerificationError('Please enter a Branch ID.');
      return;
    }
    setIsVerifyingBranch(true);
    setBranchVerificationError('');
    try {
      const adminToken = localStorage.getItem(config.auth.tokenStorageKey);
      if (!adminToken) {
        setError('Admin authentication token not found. Please log in again.');
        setIsVerifyingBranch(false);
        return;
      }

      const response = await fetch(`${config.api.baseUrl}/api/admin/auth/login-as-branch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ branchId })
      });

      const data = await response.json();

      if (response.ok && data.status === 'success') {
        const branchDoc = data.data.branch;
        const isRest = data.data.isRestaurant || Boolean(branchDoc?.cuisineTypes || branchDoc?.restaurantFrontImage || branchDoc?.type === 'restaurant');

        if (isRest) {
          localStorage.setItem('eats_accessToken', data.data.accessToken || adminToken);
          navigate('/admin/manage-restaurant', { state: { restaurant: branchDoc } });
        } else {
          navigate('/admin/manage-branch', { state: { branch: branchDoc } });
        }
      } else {
        setBranchVerificationError(data.message || 'Failed to verify branch. Please check the ID and try again.');
      }
    } catch (error) {
      console.error('Branch verification failed:', error);
      setBranchVerificationError('An unexpected error occurred. Please try again later.');
    } finally {
      setIsVerifyingBranch(false);
    }
  };

  const handleVerifyAndManageRestaurant = async () => {
    if (!restaurantId) {
      setRestaurantVerificationError('Please enter a Restaurant ID.');
      return;
    }
    setIsVerifyingRestaurant(true);
    setRestaurantVerificationError('');
    try {
      const data = await restaurantMenuService.verifyAndLoginAsRestaurant(restaurantId);
      navigate('/admin/manage-restaurant', { state: { restaurant: data.restaurant } });
    } catch (err: any) {
      console.error('Restaurant verification failed:', err);
      setRestaurantVerificationError(err.message || 'Failed to verify restaurant. Please verify the Restaurant ID.');
    } finally {
      setIsVerifyingRestaurant(false);
    }
  };

  const handleEditProduct = (product: AffiliateProduct) => {
    setProductToEdit(product);
    setEditModalOpen(true);
  };

  const handleProductUpdated = (updatedProduct: AffiliateProduct) => {
    if (updatedProduct.isActive) {
      setActiveAffiliateProducts(prev => 
        prev.map(p => p._id === updatedProduct._id ? updatedProduct : p)
      );
      setInactiveAffiliateProducts(prev => prev.filter(p => p._id !== updatedProduct._id));
    } else {
      setInactiveAffiliateProducts(prev => 
        prev.map(p => p._id === updatedProduct._id ? updatedProduct : p)
      );
      setActiveAffiliateProducts(prev => prev.filter(p => p._id !== updatedProduct._id));
    }
    setEditModalOpen(false);
    setProductToEdit(null);
  };

  const handleDeleteProduct = (product: AffiliateProduct) => {
    setProductToDelete(product);
    setDeleteDialogOpen(true);
  };

  const confirmDeleteProduct = async () => {
    if (!productToDelete) return;
    setIsDeleting(true);
    try {
      await affiliateService.deleteProduct(productToDelete._id);
      setActiveAffiliateProducts(prev => prev.filter(p => p._id !== productToDelete._id));
      setInactiveAffiliateProducts(prev => [...prev, { ...productToDelete, isActive: false }]);
    } catch (error) {
      console.error('Failed to deactivate product:', error);
      setAffiliateProductsError('Failed to deactivate product. Please try again.');
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
      setProductToDelete(null);
    }
  };

  const fetchAffiliateProducts = async () => {
    setIsLoadingAffiliateProducts(true);
    setAffiliateProductsError('');
    try {
      const products = await affiliateService.getProducts();
      setActiveAffiliateProducts(products.filter(p => p.isActive));
      setInactiveAffiliateProducts(products.filter(p => !p.isActive));
    } catch (error) {
      console.error('Failed to fetch affiliate products:', error);
      setAffiliateProductsError('Failed to load affiliate products.');
    } finally {
      setIsLoadingAffiliateProducts(false);
    }
  };

  const renderAffiliatesDashboardView = () => (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Affiliate Products</h2>
        <div>
          <button
            onClick={() => setCurrentView('inactiveAffiliateProducts')}
            className="text-sm text-dokirana-primary hover:underline mr-4"
          >
            View Inactive Products ({inactiveAffiliateProducts.length})
          </button>
          <button
            onClick={() => navigate('/create-affiliate-product')}
            className="bg-dokirana-primary text-white py-2 px-4 rounded-md hover:bg-dokirana-secondary transition-colors"
          >
            Create New Product
          </button>
        </div>
      </div>

      {isLoadingAffiliateProducts ? (
        <p>Loading products...</p>
      ) : affiliateProductsError ? (
        <p className="text-red-500">{affiliateProductsError}</p>
      ) : activeAffiliateProducts.length === 0 ? (
        <p>No active affiliate products found.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Link</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {activeAffiliateProducts.map((product) => (
                <tr key={product._id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10">
                        <img className="h-10 w-10 rounded-full object-cover" src={product.imageUrl} alt={product.name} />
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">{product.name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <a href={product.affiliateLink} target="_blank" rel="noopener noreferrer" className="text-dokirana-primary hover:underline">
                      <ExternalLink className="h-4 w-4 inline-block" /> View Link
                    </a>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button onClick={() => handleEditProduct(product)} className="text-indigo-600 hover:text-indigo-900 mr-4"><Edit className="h-5 w-5" /></button>
                    <button onClick={() => handleDeleteProduct(product)} className="text-red-600 hover:text-red-900"><Trash2 className="h-5 w-5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button onClick={() => setCurrentView('dashboard')} className="mt-4 text-sm text-dokirana-primary hover:underline">Back to Dashboard</button>
    </div>
  );

  const renderInactiveAffiliateProductsView = () => (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-2xl font-bold mb-4">Inactive Affiliate Products</h2>
      {isLoadingAffiliateProducts ? (
        <p>Loading products...</p>
      ) : affiliateProductsError ? (
        <p className="text-red-500">{affiliateProductsError}</p>
      ) : inactiveAffiliateProducts.length === 0 ? (
        <p>No inactive affiliate products found.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Link</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {inactiveAffiliateProducts.map((product) => (
                <tr key={product._id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10">
                        <img className="h-10 w-10 rounded-full object-cover" src={product.imageUrl} alt={product.name} />
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">{product.name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <a href={product.affiliateLink} target="_blank" rel="noopener noreferrer" className="text-dokirana-primary hover:underline">
                      <ExternalLink className="h-4 w-4 inline-block" /> View Link
                    </a>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button onClick={() => handleEditProduct(product)} className="text-indigo-600 hover:text-indigo-900"><Edit className="h-5 w-5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button onClick={() => setCurrentView('affiliatesDashboard')} className="mt-4 text-sm text-dokirana-primary hover:underline">Back to Active Products</button>
    </div>
  );

  const renderDashboardView = () => {
    if (isLoading) return <p>Loading dashboard...</p>;
    if (error) return <p className="text-red-500">{error}</p>;
    if (!adminData) return <p>No admin data found.</p>;

    return (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-3">Admin Profile</h3>
            <p><strong>Name:</strong> {adminData.name}</p>
            <p><strong>Email:</strong> {adminData.email}</p>
            <p><strong>Role:</strong> {adminData.role}</p>
          </div>
          
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-3">Kirana Branch Management</h3>
            <div className="space-y-4">
              <div>
                <label htmlFor="branch-id" className="block text-sm font-medium text-gray-700">Kirana Branch ID</label>
                <input
                  type="text"
                  id="branch-id"
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-dokirana-primary focus:border-dokirana-primary sm:text-sm"
                  placeholder="Enter Kirana Branch ID to manage"
                />
              </div>
              <button
                onClick={handleVerifyAndManageBranch}
                disabled={isVerifyingBranch}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-dokirana-primary hover:bg-dokirana-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-dokirana-primary disabled:opacity-50"
              >
                {isVerifyingBranch ? 'Verifying...' : 'Verify & Manage Kirana Branch'}
              </button>
              {branchVerificationError && <p className="mt-2 text-sm text-red-600">{branchVerificationError}</p>}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6 border-t-4 border-orange-500">
            <div className="flex items-center gap-2 mb-3">
              <span className="p-1.5 bg-orange-100 text-orange-600 rounded-lg">
                <UtensilsCrossed className="w-4 h-4" />
              </span>
              <h3 className="text-lg font-semibold text-gray-900">Restaurant Menu (DK Eats)</h3>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="restaurant-id" className="block text-sm font-medium text-gray-700">
                  Restaurant ID
                </label>
                <input
                  type="text"
                  id="restaurant-id"
                  value={restaurantId}
                  onChange={(e) => setRestaurantId(e.target.value)}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                  placeholder="Enter Restaurant ID (e.g. 6a9736c204cfc851f7d618ab)"
                />
              </div>
              <button
                onClick={handleVerifyAndManageRestaurant}
                disabled={isVerifyingRestaurant}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isVerifyingRestaurant ? 'Verifying...' : 'Verify & Manage Restaurant Products'}
              </button>
              {restaurantVerificationError && (
                <p className="mt-2 text-sm text-red-600">{restaurantVerificationError}</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6 border-t-4 border-emerald-500 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg">
                  <Layers className="w-4 h-4" />
                </span>
                <h3 className="text-lg font-semibold text-gray-900">Kirana Master Catalogue</h3>
              </div>
              <p className="text-xs text-gray-500 mb-4">
                Curate categories & master product collections dedicated to your admin account for 1-click Kirana store onboarding.
              </p>
            </div>
            <button
              onClick={() => setCurrentView('masterCatalogue')}
              className="w-full flex items-center justify-center gap-2 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Manage Master Catalogue
            </button>
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-dokirana-primary text-white py-4 px-6 shadow-md">
        <div className="container-custom flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <h1 className="text-2xl font-bold">Admin Dashboard</h1>
            <nav className="flex items-center gap-2">
              <button
                onClick={() => setCurrentView('dashboard')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  currentView === 'dashboard'
                    ? 'bg-white text-dokirana-primary shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setCurrentView('masterCatalogue')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  currentView === 'masterCatalogue'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Master Catalogue
              </button>
              <button
                onClick={() => {
                  fetchAffiliateProducts();
                  setCurrentView('affiliatesDashboard');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  currentView === 'affiliatesDashboard' || currentView === 'inactiveAffiliateProducts'
                    ? 'bg-white text-dokirana-primary shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                Affiliates
              </button>
            </nav>
          </div>
          <button
            onClick={handleLogout}
            className="bg-white text-dokirana-primary px-4 py-2 rounded-md hover:bg-gray-100 transition-colors text-sm font-semibold cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>
      
      <main className="container-custom py-8">
        {currentView === 'dashboard' && renderDashboardView()}
        {currentView === 'masterCatalogue' && adminData && (
          <MasterCatalogueManager adminId={adminData._id} adminName={adminData.name} />
        )}
        {currentView === 'affiliatesDashboard' && renderAffiliatesDashboardView()}
        {currentView === 'inactiveAffiliateProducts' && renderInactiveAffiliateProductsView()}
      </main>
      
      {productToEdit && (
        <EditAffiliateProductModal
          product={productToEdit}
          isOpen={editModalOpen}
          onClose={() => {
            setEditModalOpen(false);
            setProductToEdit(null);
          }}
          onSuccess={handleProductUpdated}
        />
      )}
      
      {productToDelete && (
        <ConfirmDialog
          isOpen={deleteDialogOpen}
          title="Deactivate Affiliate Product"
          message={`Are you sure you want to deactivate the affiliate product "${productToDelete.name}"? This will make it unavailable on the platform.`}
          confirmLabel="Deactivate"
          cancelLabel="Cancel"
          onConfirm={confirmDeleteProduct}
          onCancel={() => {
            setDeleteDialogOpen(false);
            setProductToDelete(null);
          }}
          isProcessing={isDeleting}
        />
      )}
    </div>
  );
};

export default AdminDashboard;