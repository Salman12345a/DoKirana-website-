import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Layers,
  Package,
  Search,
  Check,
  Sparkles,
  ShoppingBag,
  ArrowRight,
  Store,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import masterCatalogueService, {
  MasterCategory,
  MasterProduct
} from '../services/masterCatalogueService';
import config from '../config/config';

interface BranchState {
  _id: string;
  name: string;
  phone?: string;
  ownerName?: string;
}

const KiranaCatalogueImportScreen: React.FC = () => {
  const { branchId } = useParams<{ branchId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  // Branch info passed from BranchManagementPage
  const [branch, setBranch] = useState<BranchState | null>(null);

  // Admin info
  const [adminId, setAdminId] = useState<string>('admin_default');
  const [adminName, setAdminName] = useState<string>('Admin');

  // Wizard step: 1 = Choose Categories, 2 = Choose Products, 3 = Importing/Finished
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Step 1: Categories
  const [masterCategories, setMasterCategories] = useState<MasterCategory[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categorySearch, setCategorySearch] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);

  // Step 2: Products
  // categoryProductsCache: Record<categoryId, MasterProduct[]>
  const [categoryProductsCache, setCategoryProductsCache] = useState<Record<string, MasterProduct[]>>({});
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>('');
  const [productSearch, setProductSearch] = useState('');
  // selectionMap: Record<categoryId, string[] productIds>
  const [selectionMap, setSelectionMap] = useState<Record<string, string[]>>({});

  // Step 3: Import Progress
  const [isImporting, setIsImporting] = useState(false);
  const [importProgressText, setImportProgressText] = useState('');
  const [importProgressPercent, setImportProgressPercent] = useState(0);
  const [importResult, setImportResult] = useState<{
    success: boolean;
    importedCategoriesCount: number;
    importedProductsCount: number;
    errorMessage?: string;
  } | null>(null);

  useEffect(() => {
    // 1. Load Admin info
    try {
      const stored = localStorage.getItem(config.auth.adminInfoKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        setAdminId(parsed._id || 'admin_default');
        setAdminName(parsed.name || 'Admin');
      }
    } catch (e) {
      console.error('Failed to parse admin data:', e);
    }

    // 2. Load Branch info
    if (location.state && location.state.branch) {
      setBranch(location.state.branch);
    } else if (branchId) {
      setBranch({ _id: branchId, name: 'Kirana Store' });
    } else {
      navigate('/admin/dashboard');
    }
  }, [location, branchId, navigate]);

  useEffect(() => {
    if (adminId) {
      loadMasterCategories();
    }
  }, [adminId]);

  const loadMasterCategories = async () => {
    setIsLoadingCategories(true);
    try {
      const cats = await masterCatalogueService.getAllMasterCategories(adminId);
      setMasterCategories(cats);
    } catch (err) {
      console.error('Failed to load categories:', err);
    } finally {
      setIsLoadingCategories(false);
    }
  };

  // ── Step 1 Handlers ──
  const toggleCategorySelection = (catId: string) => {
    setSelectedCategoryIds(prev =>
      prev.includes(catId) ? prev.filter(id => id !== catId) : [...prev, catId]
    );
  };

  const selectAllCategories = () => {
    setSelectedCategoryIds(filteredCategories.map(c => c._id));
  };

  const clearCategorySelection = () => {
    setSelectedCategoryIds([]);
  };

  const handleProceedToProducts = async () => {
    if (selectedCategoryIds.length === 0) return;

    setCurrentStep(2);
    setIsLoadingProducts(true);

    const firstCatId = selectedCategoryIds[0];
    setActiveCategoryTab(firstCatId);

    // Preload products for all selected categories
    const newCache: Record<string, MasterProduct[]> = { ...categoryProductsCache };
    const newSelectionMap: Record<string, string[]> = { ...selectionMap };

    for (const catId of selectedCategoryIds) {
      const cat = masterCategories.find(c => c._id === catId);
      if (cat && !newCache[catId]) {
        try {
          const prods = await masterCatalogueService.getProductsForCategory(
            adminId,
            cat._id,
            cat.isCustom
          );
          newCache[catId] = prods;
          // By default, pre-select ALL products in the chosen category for maximum convenience
          if (!newSelectionMap[catId]) {
            newSelectionMap[catId] = prods.map(p => p._id);
          }
        } catch (err) {
          console.error(`Failed to load products for ${cat.name}:`, err);
          newCache[catId] = [];
        }
      }
    }

    setCategoryProductsCache(newCache);
    setSelectionMap(newSelectionMap);
    setIsLoadingProducts(false);
  };

  // ── Step 2 Handlers ──
  const toggleProductSelection = (catId: string, prodId: string) => {
    setSelectionMap(prev => {
      const currentSelected = prev[catId] || [];
      const updated = currentSelected.includes(prodId)
        ? currentSelected.filter(id => id !== prodId)
        : [...currentSelected, prodId];
      return { ...prev, [catId]: updated };
    });
  };

  const selectAllInActiveCategory = () => {
    if (!activeCategoryTab) return;
    const prods = categoryProductsCache[activeCategoryTab] || [];
    setSelectionMap(prev => ({
      ...prev,
      [activeCategoryTab]: prods.map(p => p._id)
    }));
  };

  const deselectAllInActiveCategory = () => {
    if (!activeCategoryTab) return;
    setSelectionMap(prev => ({
      ...prev,
      [activeCategoryTab]: []
    }));
  };

  // Calculate total selected products across all categories
  const totalSelectedProducts = Object.values(selectionMap).reduce(
    (total, ids) => total + ids.length,
    0
  );

  // ── Step 3: Run Bulk Import ──
  const handleExecuteImport = async () => {
    if (!branch?._id) return;

    setCurrentStep(3);
    setIsImporting(true);
    setImportProgressText('Starting catalogue import into Kirana store...');
    setImportProgressPercent(5);

    try {
      const result = await masterCatalogueService.importAdminCatalogueToBranch(
        branch._id,
        adminId,
        selectionMap,
        (msg, pct) => {
          setImportProgressText(msg);
          setImportProgressPercent(pct);
        }
      );

      setImportResult({
        success: true,
        importedCategoriesCount: result.importedCategoriesCount,
        importedProductsCount: result.importedProductsCount
      });
    } catch (err: any) {
      console.error('Import failed:', err);
      setImportResult({
        success: false,
        importedCategoriesCount: 0,
        importedProductsCount: 0,
        errorMessage: err.message || 'An error occurred while importing products to this branch.'
      });
    } finally {
      setIsImporting(false);
    }
  };

  const filteredCategories = masterCategories.filter(c =>
    c.name.toLowerCase().includes(categorySearch.toLowerCase().trim())
  );

  const activeCategory = masterCategories.find(c => c._id === activeCategoryTab);
  const activeProducts = (categoryProductsCache[activeCategoryTab] || []).filter(p => {
    const q = productSearch.toLowerCase().trim();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || (p.description && p.description.toLowerCase().includes(q));
  });

  const activeSelectedProductIds = selectionMap[activeCategoryTab] || [];

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate('/admin/manage-branch', { state: { branch } })}
                className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 hover:text-gray-900 transition-colors cursor-pointer"
                title="Back to Branch"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                    <Store className="w-5 h-5 text-emerald-600" />
                    {branch?.name || 'Kirana Store'}
                  </h1>
                  <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-800 rounded-full">
                    Kirana Store
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  Importing from Admin Master Catalogue (Dedicated to {adminName})
                </p>
              </div>
            </div>

            {/* Stepper Wizard Indicator */}
            <div className="flex items-center gap-2 self-start sm:self-auto text-xs font-semibold">
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                  currentStep === 1
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : selectedCategoryIds.length > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-gray-100 text-gray-500'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
                  1
                </span>
                <span>1. Select Categories</span>
              </div>

              <span className="text-gray-300">→</span>

              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                  currentStep === 2
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : totalSelectedProducts > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-gray-100 text-gray-500'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
                  2
                </span>
                <span>2. Select Products</span>
              </div>

              <span className="text-gray-300">→</span>

              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                  currentStep === 3
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-500'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
                  3
                </span>
                <span>3. Import</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* ════════════════════════════════════════════════════════════
            STEP 1: SELECT MASTER CATEGORIES
           ════════════════════════════════════════════════════════════ */}
        {currentStep === 1 && (
          <div className="space-y-6">
            {/* Guide Banner */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-2xl p-6 text-white shadow-md">
              <div className="flex items-start justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-xs font-semibold uppercase tracking-wider mb-2">
                    <Sparkles className="w-3.5 h-3.5" /> Step 1 of 2
                  </span>
                  <h2 className="text-2xl font-bold">Select Categories to Import</h2>
                  <p className="text-sm text-emerald-100 mt-1 max-w-2xl">
                    Choose which product categories should be stocked in{' '}
                    <strong>{branch?.name}</strong>. In the next step, you can review and select
                    the individual products inside each chosen category.
                  </p>
                </div>
              </div>
            </div>

            {/* Filter & Selection Controls */}
            <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search master categories..."
                  value={categorySearch}
                  onChange={e => setCategorySearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end text-xs font-semibold">
                <button
                  onClick={selectAllCategories}
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors cursor-pointer"
                >
                  Select All ({filteredCategories.length})
                </button>
                <button
                  onClick={clearCategorySelection}
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>
            </div>

            {/* Category Cards Grid */}
            {isLoadingCategories ? (
              <div className="flex flex-col items-center justify-center py-20 text-gray-500">
                <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                <p className="text-sm font-medium">Loading your dedicated master categories...</p>
              </div>
            ) : filteredCategories.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-2xl border border-gray-200 p-8">
                <Layers className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-gray-800">No categories found</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Try adjusting your search query to find categories.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {filteredCategories.map(cat => {
                  const isSelected = selectedCategoryIds.includes(cat._id);
                  return (
                    <div
                      key={cat._id}
                      onClick={() => toggleCategorySelection(cat._id)}
                      className={`relative bg-white rounded-xl p-4 border-2 transition-all cursor-pointer flex flex-col justify-between select-none ${
                        isSelected
                          ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-emerald-50/20 shadow-md'
                          : 'border-gray-200 hover:border-gray-300 hover:shadow-xs'
                      }`}
                    >
                      {/* Checkbox badge */}
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            cat.isCustom
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {cat.isCustom ? 'Custom' : 'Template'}
                        </span>
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${
                            isSelected
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-gray-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                      </div>

                      {/* Image */}
                      <div className="w-full h-24 bg-gray-50 rounded-lg p-2 flex items-center justify-center mb-3 overflow-hidden">
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="w-full h-full object-contain"
                          onError={e => {
                            (e.currentTarget as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
                          }}
                        />
                      </div>

                      {/* Title */}
                      <h4 className="font-semibold text-gray-900 text-xs capitalize text-center truncate">
                        {cat.name}
                      </h4>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Floating Bar */}
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 shadow-lg z-20">
              <div className="max-w-7xl mx-auto flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-sm">
                    {selectedCategoryIds.length}
                  </span>
                  <div>
                    <span className="text-sm font-semibold text-gray-900 block">
                      {selectedCategoryIds.length} Categories Selected
                    </span>
                    <span className="text-xs text-gray-500">
                      Click below to proceed to individual product selections
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleProceedToProducts}
                  disabled={selectedCategoryIds.length === 0}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white rounded-xl font-semibold text-sm shadow-sm transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  Proceed to Products
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════
            STEP 2: SELECT PRODUCTS IN CATEGORIES
           ════════════════════════════════════════════════════════════ */}
        {currentStep === 2 && (
          <div className="space-y-6">
            {/* Guide Banner */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-2xl p-6 text-white shadow-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-xs font-semibold uppercase tracking-wider mb-2">
                    <Sparkles className="w-3.5 h-3.5" /> Step 2 of 2
                  </span>
                  <h2 className="text-2xl font-bold">Select Products to Stock</h2>
                  <p className="text-sm text-emerald-100 mt-1">
                    Select the products you wish to import for each category. All products are
                    pre-selected for your convenience.
                  </p>
                </div>

                <div className="bg-white/10 backdrop-blur-xs px-4 py-3 rounded-xl border border-white/20 text-center sm:text-right">
                  <span className="text-xs uppercase text-emerald-200 block font-bold">
                    Total Products Selected
                  </span>
                  <span className="text-2xl font-extrabold text-white">
                    {totalSelectedProducts}
                  </span>
                </div>
              </div>
            </div>

            {/* Category Tabs Switcher */}
            <div className="bg-white rounded-xl border border-gray-200 p-2 shadow-xs flex items-center gap-2 overflow-x-auto">
              {selectedCategoryIds.map(catId => {
                const cat = masterCategories.find(c => c._id === catId);
                const isActive = activeCategoryTab === catId;
                const count = (selectionMap[catId] || []).length;
                return (
                  <button
                    key={catId}
                    onClick={() => setActiveCategoryTab(catId)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <span className="capitalize">{cat?.name || 'Category'}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Category Product Header & Actions */}
            {activeCategory && (
              <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-50 p-1 border border-gray-100 flex items-center justify-center">
                    <img
                      src={activeCategory.imageUrl}
                      alt={activeCategory.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 capitalize">
                      {activeCategory.name}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {activeSelectedProductIds.length} of{' '}
                      {(categoryProductsCache[activeCategoryTab] || []).length} products selected in
                      this category
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder={`Search in ${activeCategory.name}...`}
                      value={productSearch}
                      onChange={e => setProductSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <button
                    onClick={selectAllInActiveCategory}
                    className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    onClick={deselectAllInActiveCategory}
                    className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Deselect
                  </button>
                </div>
              </div>
            )}

            {/* Products Grid */}
            {isLoadingProducts ? (
              <div className="flex flex-col items-center justify-center py-20 text-gray-500">
                <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                <p className="text-sm font-medium">Loading products in this category...</p>
              </div>
            ) : activeProducts.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-2xl border border-gray-200 p-8">
                <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-gray-800">No products available</h3>
                <p className="text-sm text-gray-500 mt-1">
                  No products found under this category template.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {activeProducts.map(prod => {
                  const isSelected = activeSelectedProductIds.includes(prod._id);
                  return (
                    <div
                      key={prod._id}
                      onClick={() => toggleProductSelection(activeCategoryTab, prod._id)}
                      className={`relative bg-white rounded-xl p-3 border-2 transition-all cursor-pointer flex flex-col justify-between select-none ${
                        isSelected
                          ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-emerald-50/20 shadow-sm'
                          : 'border-gray-200 hover:border-gray-300 hover:shadow-xs'
                      }`}
                    >
                      {/* Checkbox */}
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold text-gray-500 uppercase">
                          {prod.quantity ? `${prod.quantity} ${prod.unit || 'kg'}` : (prod.unit || 'kg')}
                        </span>
                        <div
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-all ${
                            isSelected
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-gray-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                      </div>

                      {/* Product Image */}
                      <div className="w-full h-24 bg-gray-50 rounded-lg p-2 flex items-center justify-center mb-2 overflow-hidden">
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          className="w-full h-full object-contain"
                          onError={e => {
                            (e.currentTarget as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
                          }}
                        />
                      </div>

                      {/* Product Name & Suggested Price */}
                      <div>
                        <h4 className="font-semibold text-gray-900 text-xs line-clamp-1">
                          {prod.name}
                        </h4>
                        <span className="text-xs font-bold text-emerald-700 mt-0.5 block">
                          {prod.suggestedPrice > 0 ? `₹${prod.suggestedPrice}` : 'MRP'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Floating Bar */}
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 shadow-lg z-20">
              <div className="max-w-7xl mx-auto flex items-center justify-between">
                <button
                  onClick={() => setCurrentStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Categories
                </button>

                <div className="flex items-center gap-4">
                  <div className="text-right hidden sm:block">
                    <span className="text-xs font-semibold text-gray-900 block">
                      {selectedCategoryIds.length} Categories • {totalSelectedProducts} Products
                    </span>
                    <span className="text-[11px] text-gray-500">
                      Ready to populate into {branch?.name}
                    </span>
                  </div>

                  <button
                    onClick={handleExecuteImport}
                    disabled={totalSelectedProducts === 0}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white rounded-xl font-semibold text-sm shadow-md transition-all cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Import into Branch Now
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════
            STEP 3: IMPORTING PROGRESS & CELEBRATION
           ════════════════════════════════════════════════════════════ */}
        {currentStep === 3 && (
          <div className="max-w-xl mx-auto py-12">
            <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-xl text-center">
              {isImporting ? (
                <div>
                  <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Importing Catalogue</h3>
                  <p className="text-sm text-gray-600 mb-6 font-medium">
                    {importProgressText}
                  </p>

                  {/* Progress Bar */}
                  <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden mb-2">
                    <div
                      className="bg-emerald-600 h-3 rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${importProgressPercent}%` }}
                    ></div>
                  </div>
                  <span className="text-xs font-bold text-emerald-700">
                    {importProgressPercent}% Completed
                  </span>
                </div>
              ) : importResult?.success ? (
                <div>
                  <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 className="w-10 h-10" />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Import Complete!</h3>
                  <p className="text-sm text-gray-600 mb-6">
                    Successfully imported{' '}
                    <strong>{importResult.importedCategoriesCount} categories</strong> and{' '}
                    <strong>{importResult.importedProductsCount} products</strong> into{' '}
                    <strong>{branch?.name}</strong>.
                  </p>

                  <div className="space-y-3">
                    <button
                      onClick={() =>
                        navigate(`/admin/manage-branch/${branch?._id}/inventory`, {
                          state: { branch }
                        })
                      }
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm shadow-md transition-colors cursor-pointer"
                    >
                      <Layers className="w-4 h-4" />
                      View Branch Inventory
                    </button>

                    <button
                      onClick={() => navigate('/admin/manage-branch', { state: { branch } })}
                      className="w-full px-5 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
                    >
                      Return to Branch Overview
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <AlertCircle className="w-10 h-10" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Import Failed</h3>
                  <p className="text-sm text-red-600 mb-6">
                    {importResult?.errorMessage || 'Failed to complete import.'}
                  </p>
                  <button
                    onClick={() => setCurrentStep(2)}
                    className="px-6 py-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-xs font-semibold"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default KiranaCatalogueImportScreen;
