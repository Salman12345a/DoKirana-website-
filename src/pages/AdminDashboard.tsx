import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UtensilsCrossed, Layers, Sparkles } from 'lucide-react';
import restaurantMenuService from '../services/restaurantMenuService';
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
  const [currentView, setCurrentView] = useState<'dashboard' | 'masterCatalogue'>('dashboard');

  // Branch verification states
  const [branchId, setBranchId] = useState('');
  const [isVerifyingBranch, setIsVerifyingBranch] = useState(false);
  const [branchVerificationError, setBranchVerificationError] = useState('');

  // Restaurant verification states (DK Eats)
  const [restaurantId, setRestaurantId] = useState('');
  const [isVerifyingRestaurant, setIsVerifyingRestaurant] = useState(false);
  const [restaurantVerificationError, setRestaurantVerificationError] = useState('');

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
      </main>
    </div>
  );
};

export default AdminDashboard;