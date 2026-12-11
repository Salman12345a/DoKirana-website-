import React, { useState, useEffect, useRef } from 'react';
import {
  Layers,
  Plus,
  Search,
  ArrowLeft,
  Package,
  Trash2,
  Tag,
  ShieldCheck,
  FolderOpen,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  Image,
  X,
  Loader2,
  Pencil
} from 'lucide-react';
import masterCatalogueService, {
  MasterCategory,
  MasterProduct
} from '../../services/masterCatalogueService';
import affiliateService from '../../services/affiliateService';

interface MasterCatalogueManagerProps {
  adminId: string;
  adminName: string;
}

const MasterCatalogueManager: React.FC<MasterCatalogueManagerProps> = ({ adminId, adminName }) => {
  // Navigation state: 'categories' view or 'category-detail' view
  const [currentView, setCurrentView] = useState<'categories' | 'category-detail'>('categories');
  const [selectedCategory, setSelectedCategory] = useState<MasterCategory | null>(null);

  // Categories state
  const [categories, setCategories] = useState<MasterCategory[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoriesFilter, setCategoriesFilter] = useState<'all' | 'default' | 'custom'>('all');
  const [categorySearchQuery, setCategorySearchQuery] = useState('');

  // Products state for selected category
  const [products, setProducts] = useState<MasterProduct[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [productSearchQuery, setProductSearchQuery] = useState('');

  // Category Modal state
  const [isCreateCatModalOpen, setIsCreateCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MasterCategory | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDescription, setNewCatDescription] = useState('');
  const [newCatImageUrl, setNewCatImageUrl] = useState('');
  const [catImageFile, setCatImageFile] = useState<File | null>(null);
  const [catImagePreview, setCatImagePreview] = useState<string | null>(null);
  const [isUploadingCatImage, setIsUploadingCatImage] = useState(false);
  const [catUseUrlMode, setCatUseUrlMode] = useState(false);
  const catFileInputRef = useRef<HTMLInputElement>(null);

  // Product Modal state
  const [isCreateProdModalOpen, setIsCreateProdModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<MasterProduct | null>(null);
  const [newProdName, setNewProdName] = useState('');
  const [newProdDescription, setNewProdDescription] = useState('');
  const [newProdPrice, setNewProdPrice] = useState<number>(0);
  const [newProdQuantity, setNewProdQuantity] = useState('1');
  const [newProdUnit, setNewProdUnit] = useState('kg');
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [newProdIsPacket, setNewProdIsPacket] = useState(false);
  const [prodImageFile, setProdImageFile] = useState<File | null>(null);
  const [prodImagePreview, setProdImagePreview] = useState<string | null>(null);
  const [isUploadingProdImage, setIsUploadingProdImage] = useState(false);
  const [prodUseUrlMode, setProdUseUrlMode] = useState(false);
  const prodFileInputRef = useRef<HTMLInputElement>(null);

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);

  useEffect(() => {
    loadCategories();
  }, [adminId]);

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const loadCategories = async () => {
    setIsLoadingCategories(true);
    try {
      const data = await masterCatalogueService.getAllMasterCategories(adminId);
      setCategories(data);
    } catch (err) {
      console.error('Failed to load master categories:', err);
      showNotification('Failed to load categories. Please check connection.', 'error');
    } finally {
      setIsLoadingCategories(false);
    }
  };

  const handleOpenCategory = async (category: MasterCategory) => {
    setSelectedCategory(category);
    setCurrentView('category-detail');
    setIsLoadingProducts(true);
    setProductSearchQuery('');

    try {
      const prods = await masterCatalogueService.getProductsForCategory(
        adminId,
        category._id,
        category.isCustom
      );
      setProducts(prods);
    } catch (err) {
      console.error('Failed to load products for category:', err);
      showNotification('Failed to load products for this category.', 'error');
    } finally {
      setIsLoadingProducts(false);
    }
  };

  /**
   * Upload an image file to S3/GCS or convert to safe Data URL
   */
  const uploadImageFile = async (file: File): Promise<string> => {
    try {
      const uploadData = await affiliateService.getUploadUrl();
      if (uploadData?.uploadUrl) {
        const xhr = new XMLHttpRequest();
        await new Promise<void>((resolve, reject) => {
          xhr.open('PUT', uploadData.uploadUrl);
          xhr.setRequestHeader('Content-Type', file.type || 'image/jpeg');
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else {
              reject(new Error(`Upload failed with status: ${xhr.status}`));
            }
          };
          xhr.onerror = () => reject(new Error('Network error during file upload'));
          xhr.send(file);
        });

        const publicUrl = uploadData.uploadUrl.split('?')[0];
        if (publicUrl) return publicUrl;
      }
    } catch (err) {
      console.warn('Direct cloud upload failed, using local Data URL fallback:', err);
    }

    // High quality resilient fallback: Base64 data URL
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  };

  // ── Category Image Selection Handlers ──
  const handleCatFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (catImagePreview?.startsWith('blob:')) {
        URL.revokeObjectURL(catImagePreview);
      }
      setCatImageFile(file);
      setCatImagePreview(URL.createObjectURL(file));
    }
  };

  const removeCatImage = () => {
    if (catImagePreview?.startsWith('blob:')) {
      URL.revokeObjectURL(catImagePreview);
    }
    setCatImageFile(null);
    setCatImagePreview(null);
    if (catFileInputRef.current) {
      catFileInputRef.current.value = '';
    }
  };

  const openCreateCatModal = () => {
    removeCatImage();
    setEditingCategory(null);
    setNewCatName('');
    setNewCatDescription('');
    setNewCatImageUrl('');
    setCatUseUrlMode(false);
    setIsCreateCatModalOpen(true);
  };

  const openEditCatModal = (category: MasterCategory) => {
    removeCatImage();
    setEditingCategory(category);
    setNewCatName(category.name);
    setNewCatDescription(category.description || '');
    setNewCatImageUrl(category.imageUrl || '');
    setCatImagePreview(category.imageUrl || null);
    setCatUseUrlMode(false);
    setIsCreateCatModalOpen(true);
  };

  const closeCatModal = () => {
    setIsCreateCatModalOpen(false);
    setEditingCategory(null);
    setNewCatName('');
    setNewCatDescription('');
    setNewCatImageUrl('');
    setCatUseUrlMode(false);
    removeCatImage();
  };

  // ── Product Image Selection Handlers ──
  const handleProdFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (prodImagePreview?.startsWith('blob:')) {
        URL.revokeObjectURL(prodImagePreview);
      }
      setProdImageFile(file);
      setProdImagePreview(URL.createObjectURL(file));
    }
  };

  const removeProdImage = () => {
    if (prodImagePreview?.startsWith('blob:')) {
      URL.revokeObjectURL(prodImagePreview);
    }
    setProdImageFile(null);
    setProdImagePreview(null);
    if (prodFileInputRef.current) {
      prodFileInputRef.current.value = '';
    }
  };

  const openCreateProdModal = () => {
    removeProdImage();
    setEditingProduct(null);
    setNewProdName('');
    setNewProdDescription('');
    setNewProdPrice(0);
    setNewProdQuantity('1');
    setNewProdUnit('kg');
    setNewProdImageUrl('');
    setNewProdIsPacket(false);
    setProdUseUrlMode(false);
    setIsCreateProdModalOpen(true);
  };

  const openEditProdModal = (product: MasterProduct) => {
    removeProdImage();
    setEditingProduct(product);
    setNewProdName(product.name);
    setNewProdDescription(product.description || '');
    setNewProdPrice(product.suggestedPrice ?? 0);
    setNewProdQuantity(product.quantity || '1');
    setNewProdUnit(product.unit || 'kg');
    setNewProdImageUrl(product.imageUrl || '');
    setNewProdIsPacket(Boolean(product.isPacket));
    setProdImagePreview(product.imageUrl || null);
    setProdUseUrlMode(false);
    setIsCreateProdModalOpen(true);
  };

  const closeProdModal = () => {
    setIsCreateProdModalOpen(false);
    setEditingProduct(null);
    setNewProdName('');
    setNewProdDescription('');
    setNewProdPrice(0);
    setNewProdQuantity('1');
    setNewProdUnit('kg');
    setNewProdImageUrl('');
    setNewProdIsPacket(false);
    setProdUseUrlMode(false);
    removeProdImage();
  };

  // ── Category Create / Update Submit ──
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) {
      showNotification('Category name is required', 'error');
      return;
    }

    setIsUploadingCatImage(true);
    try {
      let finalImageUrl = newCatImageUrl.trim();

      if (editingCategory) {
        if (catUseUrlMode) {
          if (!finalImageUrl) {
            showNotification('Please enter a valid category image URL or switch to file upload', 'error');
            return;
          }
        } else if (catImageFile) {
          finalImageUrl = await uploadImageFile(catImageFile);
        } else if (catImagePreview) {
          finalImageUrl = editingCategory.imageUrl;
        } else {
          showNotification('Please upload a new category photo, restore the current photo, or paste an image URL', 'error');
          return;
        }

        const updated = await masterCatalogueService.updateAdminCustomCategory(
          adminId,
          editingCategory._id,
          {
            name: newCatName.trim(),
            description: newCatDescription.trim(),
            imageUrl: finalImageUrl,
            isCustom: editingCategory.isCustom,
          }
        );

        setCategories(prev => prev.map(c => (c._id === updated._id ? updated : c)));
        if (selectedCategory?._id === updated._id) {
          setSelectedCategory(updated);
        }
        closeCatModal();
        showNotification(`Category "${updated.name}" updated!`);
      } else {
        if (catImageFile) {
          finalImageUrl = await uploadImageFile(catImageFile);
        }

        if (!finalImageUrl) {
          finalImageUrl = 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
        }

        const created = await masterCatalogueService.createAdminCustomCategory(adminId, {
          name: newCatName.trim(),
          description: newCatDescription.trim(),
          imageUrl: finalImageUrl,
        });

        setCategories(prev => [created, ...prev.filter(c => c._id !== created._id)]);
        closeCatModal();
        showNotification(`Category "${created.name}" saved to server catalogue!`);
      }
    } catch (err: any) {
      showNotification(err.message || (editingCategory ? 'Failed to update category' : 'Failed to create category'), 'error');
    } finally {
      setIsUploadingCatImage(false);
    }
  };

  const handleDeleteCategory = async (catId: string, catName: string) => {
    if (
      !window.confirm(
        `Delete category "${catName}" from the Master Catalogue?\n\nThis only removes it from the Master Catalogue; existing Kirana branch inventories will not be affected.`
      )
    ) {
      return;
    }

    setDeletingCategoryId(catId);
    try {
      await masterCatalogueService.deleteAdminCustomCategory(adminId, catId);
      setCategories(prev => prev.filter(c => c._id !== catId));
      if (selectedCategory?._id === catId) {
        setSelectedCategory(null);
        setProducts([]);
        setCurrentView('categories');
      }
      showNotification(`Category "${catName}" removed from Master Catalogue.`);
    } catch (err: any) {
      showNotification(err.message || 'Failed to delete category', 'error');
    } finally {
      setDeletingCategoryId(null);
    }
  };

  // ── Product Create / Update Submit ──
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory) return;
    if (!newProdName.trim()) {
      showNotification('Product name is required', 'error');
      return;
    }

    setIsUploadingProdImage(true);
    try {
      let finalImageUrl = newProdImageUrl.trim();

      if (editingProduct) {
        if (prodUseUrlMode) {
          if (!finalImageUrl) {
            showNotification('Please enter a valid product image URL or switch to file upload', 'error');
            return;
          }
        } else if (prodImageFile) {
          finalImageUrl = await uploadImageFile(prodImageFile);
        } else if (prodImagePreview) {
          finalImageUrl = editingProduct.imageUrl;
        } else {
          showNotification('Please upload a new product photo, restore the current photo, or paste an image URL', 'error');
          return;
        }

        const updated = await masterCatalogueService.updateAdminCustomProduct(
          adminId,
          editingProduct._id,
          {
            name: newProdName.trim(),
            description: newProdDescription.trim(),
            suggestedPrice: Number(newProdPrice) || 0,
            quantity: newProdQuantity.trim() || '1',
            unit: newProdUnit.trim() || 'kg',
            categoryId: selectedCategory._id,
            categoryName: selectedCategory.name,
            imageUrl: finalImageUrl,
            isPacket: newProdIsPacket,
            isCustom: editingProduct.isCustom,
          }
        );

        setProducts(prev => prev.map(p => (p._id === updated._id ? updated : p)));
        closeProdModal();
        showNotification(`Product "${updated.name}" updated!`);
      } else {
        if (prodImageFile) {
          finalImageUrl = await uploadImageFile(prodImageFile);
        }

        if (!finalImageUrl) {
          finalImageUrl = 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
        }

        const created = await masterCatalogueService.createAdminCustomProduct(adminId, {
          name: newProdName.trim(),
          description: newProdDescription.trim(),
          suggestedPrice: Number(newProdPrice) || 0,
          quantity: newProdQuantity.trim() || '1',
          unit: newProdUnit.trim() || 'kg',
          categoryId: selectedCategory._id,
          categoryName: selectedCategory.name,
          imageUrl: finalImageUrl,
          isPacket: newProdIsPacket,
        });

        setProducts(prev => [created, ...prev.filter(p => p._id !== created._id)]);
        closeProdModal();
        showNotification(`Product "${created.name}" added to "${selectedCategory.name}" on server!`);
      }
    } catch (err: any) {
      showNotification(err.message || (editingProduct ? 'Failed to update product' : 'Failed to create product'), 'error');
    } finally {
      setIsUploadingProdImage(false);
    }
  };

  const handleDeleteProduct = async (productId: string, productName: string) => {
    if (
      !window.confirm(
        `Remove "${productName}" from the Master Catalogue?\n\nThis only removes it from the Master Catalogue; existing Kirana branch products will not be affected.`
      )
    ) {
      return;
    }

    setDeletingProductId(productId);
    try {
      await masterCatalogueService.deleteAdminCustomProduct(adminId, productId);
      setProducts(prev => prev.filter(p => p._id !== productId));
      showNotification(`Product "${productName}" removed from Master Catalogue.`);
    } catch (err: any) {
      showNotification(err.message || 'Failed to delete product', 'error');
    } finally {
      setDeletingProductId(null);
    }
  };

  // Filtered categories
  const filteredCategories = categories.filter(c => {
    const matchesFilter =
      categoriesFilter === 'all'
        ? true
        : categoriesFilter === 'custom'
        ? c.isCustom
        : !c.isCustom;
    const matchesQuery = c.name.toLowerCase().includes(categorySearchQuery.toLowerCase());
    return matchesFilter && matchesQuery;
  });

  // Filtered products
  const filteredProducts = products.filter(p => {
    const q = productSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || (p.description && p.description.toLowerCase().includes(q));
  });

  const defaultCount = categories.filter(c => !c.isCustom).length;
  const customCount = categories.filter(c => c.isCustom).length;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-lg flex items-center gap-3 transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
          )}
          <p className="text-sm font-medium">{notification.message}</p>
        </div>
      )}

      {/* VIEW 1: Categories List */}
      {currentView === 'categories' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {/* Header */}
          <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-emerald-50/50 to-white">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
                    <Layers className="w-5 h-5" />
                  </span>
                  <h2 className="text-2xl font-bold text-gray-900">Master Catalogue</h2>
                  <span className="px-2.5 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-800 rounded-full flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Dedicated to {adminName || 'Admin'}
                  </span>
                </div>
                <p className="text-sm text-gray-600">
                  Manage categories and product collections. Upload photos directly for custom categories & products.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={openCreateCatModal}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium text-sm shadow-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Create Custom Category
                </button>
              </div>
            </div>

            {/* Quick Stats Pill Bar */}
            <div className="flex flex-wrap items-center gap-4 mt-6 pt-4 border-t border-gray-100 text-sm">
              <div className="flex items-center gap-2 text-gray-700 font-medium">
                <FolderOpen className="w-4 h-4 text-emerald-600" />
                <span>Total Master Categories: <strong>{categories.length}</strong></span>
              </div>
              <span className="text-gray-300">•</span>
              <div className="text-gray-600">
                Default Templates: <strong>{defaultCount}</strong>
              </div>
              <span className="text-gray-300">•</span>
              <div className="text-gray-600">
                Your Custom Categories: <strong>{customCount}</strong>
              </div>
            </div>
          </div>

          {/* Filter Bar & Search */}
          <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Tabs */}
            <div className="flex items-center bg-gray-200/70 p-1 rounded-lg w-full md:w-auto">
              <button
                onClick={() => setCategoriesFilter('all')}
                className={`flex-1 md:flex-none px-4 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
                  categoriesFilter === 'all'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                All ({categories.length})
              </button>
              <button
                onClick={() => setCategoriesFilter('default')}
                className={`flex-1 md:flex-none px-4 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
                  categoriesFilter === 'default'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Default Templates ({defaultCount})
              </button>
              <button
                onClick={() => setCategoriesFilter('custom')}
                className={`flex-1 md:flex-none px-4 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
                  categoriesFilter === 'custom'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                My Custom ({customCount})
              </button>
            </div>

            {/* Search */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search categories..."
                value={categorySearchQuery}
                onChange={e => setCategorySearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Categories Grid */}
          <div className="p-6">
            {isLoadingCategories ? (
              <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                <p className="text-sm font-medium">Loading your master catalogue categories...</p>
              </div>
            ) : filteredCategories.length === 0 ? (
              <div className="text-center py-16 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                <Layers className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-gray-800">No categories found</h3>
                <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
                  {categorySearchQuery
                    ? `No categories match "${categorySearchQuery}".`
                    : 'You have not added any categories to this view yet.'}
                </p>
                {categorySearchQuery && (
                  <button
                    onClick={() => setCategorySearchQuery('')}
                    className="mt-3 text-xs text-emerald-600 font-semibold hover:underline cursor-pointer"
                  >
                    Clear search query
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredCategories.map(cat => (
                  <div
                    key={cat._id}
                    onClick={() => handleOpenCategory(cat)}
                    className="group relative bg-white border border-gray-200 hover:border-emerald-500 rounded-xl p-4 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-14 rounded-lg bg-gray-50 p-1 border border-gray-100 flex-shrink-0 flex items-center justify-center overflow-hidden">
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                          onError={e => {
                            (e.currentTarget as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
                          }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          {cat.isCustom ? (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-amber-100 text-amber-800 rounded">
                              Custom
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-blue-100 text-blue-800 rounded">
                              Template
                            </span>
                          )}
                        </div>
                        <h4 className="font-semibold text-gray-900 text-sm capitalize truncate group-hover:text-emerald-700 transition-colors">
                          {cat.name}
                        </h4>
                        {cat.description && (
                          <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                      <span className="flex items-center gap-1 font-medium group-hover:text-emerald-600">
                        <Package className="w-3.5 h-3.5" />
                        Explore Products →
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            openEditCatModal(cat);
                          }}
                          className="p-1.5 text-gray-400 hover:text-emerald-600 rounded-md hover:bg-emerald-50 transition-colors cursor-pointer"
                          title="Edit Category & Photo"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingCategoryId === cat._id}
                          onClick={e => {
                            e.stopPropagation();
                            handleDeleteCategory(cat._id, cat.name);
                          }}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded-md hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer"
                          title="Delete Category from Master Catalogue"
                        >
                          {deletingCategoryId === cat._id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: Category Detail & Product Collection */}
      {currentView === 'category-detail' && selectedCategory && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {/* Header */}
          <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-emerald-50/50 to-white">
            <button
              onClick={() => {
                setCurrentView('categories');
                setSelectedCategory(null);
              }}
              className="inline-flex items-center text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline mb-4 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" />
              Back to Master Categories
            </button>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-white p-2 border border-gray-200 shadow-sm flex items-center justify-center overflow-hidden flex-shrink-0">
                  <img
                    src={selectedCategory.imageUrl}
                    alt={selectedCategory.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold text-gray-900 capitalize">
                      {selectedCategory.name}
                    </h2>
                    {selectedCategory.isCustom ? (
                      <span className="px-2 py-0.5 text-xs font-semibold bg-amber-100 text-amber-800 rounded-full">
                        Admin Custom
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-xs font-semibold bg-blue-100 text-blue-800 rounded-full">
                        Default Template
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">
                    {selectedCategory.description || 'Collection of products under this category'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openEditCatModal(selectedCategory)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg font-medium text-sm transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  Edit Category
                </button>
                <button
                  type="button"
                  disabled={deletingCategoryId === selectedCategory._id}
                  onClick={() => handleDeleteCategory(selectedCategory._id, selectedCategory.name)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-medium text-sm transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {deletingCategoryId === selectedCategory._id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  Delete Category
                </button>
                <button
                  onClick={openCreateProdModal}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium text-sm shadow-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Product to Collection
                </button>
              </div>
            </div>

            {/* Product count */}
            <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
              <span>
                Total Products in this Category: <strong>{products.length}</strong>
              </span>
              <span className="italic">
                These products will be available when importing this category into Kirana branches.
              </span>
            </div>
          </div>

          {/* Search bar inside category */}
          <div className="p-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between gap-4">
            <div className="relative w-full max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={`Search products in ${selectedCategory.name}...`}
                value={productSearchQuery}
                onChange={e => setProductSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              />
            </div>
            {productSearchQuery && (
              <span className="text-xs text-gray-500">
                Found {filteredProducts.length} of {products.length} products
              </span>
            )}
          </div>

          {/* Products Grid */}
          <div className="p-6">
            {isLoadingProducts ? (
              <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                <p className="text-sm font-medium">Loading products in this category...</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-16 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-gray-800">No products found</h3>
                <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
                  {productSearchQuery
                    ? `No products match "${productSearchQuery}".`
                    : 'No products are currently in this category. Click "Add Product to Collection" to add one.'}
                </p>
                <button
                  onClick={openCreateProdModal}
                  className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add First Product
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {filteredProducts.map(prod => (
                  <div
                    key={prod._id}
                    className="group bg-white border border-gray-200 hover:border-emerald-400 rounded-xl p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-full h-36 bg-gray-50 rounded-lg mb-3 flex items-center justify-center p-2 border border-gray-100 overflow-hidden">
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                          onError={e => {
                            (e.currentTarget as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded">
                          {prod.quantity ? `${prod.quantity} ${prod.unit || 'kg'}` : (prod.unit || 'kg')}
                        </span>
                        {prod.isPacket && (
                          <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded">
                            Packet
                          </span>
                        )}
                        {prod.isCustom && (
                          <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded">
                            Custom
                          </span>
                        )}
                      </div>

                      <h4 className="font-semibold text-gray-900 text-sm line-clamp-1 mt-1">
                        {prod.name}
                      </h4>

                      {prod.description && (
                        <p className="text-xs text-gray-500 line-clamp-2 mt-1">
                          {prod.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase text-gray-400 font-bold block">
                          Suggested Price
                        </span>
                        <span className="text-sm font-bold text-emerald-700">
                          {prod.suggestedPrice > 0 ? `₹${prod.suggestedPrice}` : 'At Branch MRP'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditProdModal(prod)}
                          className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                          title="Edit Product & Photo"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingProductId === prod._id}
                          onClick={() => handleDeleteProduct(prod._id, prod.name)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md disabled:opacity-50 transition-colors cursor-pointer"
                          title="Delete Product from Master Catalogue"
                        >
                          {deletingProductId === prod._id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          MODAL: Create / Edit Category with Image Upload
         ══════════════════════════════════════════════════════════ */}
      {isCreateCatModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xl font-bold text-gray-900">
                {editingCategory ? 'Update Category' : 'Create Custom Category'}
              </h3>
              <button
                type="button"
                onClick={closeCatModal}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-4">
              {editingCategory
                ? 'Update category details or replace its photo in the Master Catalogue.'
                : 'Add a new category dedicated to your Admin master catalogue.'}
            </p>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Organic Pulses, Frozen Foods"
                  value={newCatName}
                  onChange={e => setNewCatName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Brief description for this category..."
                  value={newCatDescription}
                  onChange={e => setNewCatDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              {/* Category Image Upload Dropzone */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-gray-700">
                    Category Image
                  </label>
                  <button
                    type="button"
                    onClick={() => setCatUseUrlMode(!catUseUrlMode)}
                    className="text-[11px] font-medium text-emerald-600 hover:underline cursor-pointer"
                  >
                    {catUseUrlMode ? 'Switch to File Upload' : 'Or paste Image URL'}
                  </button>
                </div>

                {!catUseUrlMode ? (
                  <div>
                    {catImagePreview ? (
                      <div className="relative rounded-xl border border-emerald-200 bg-emerald-50/30 p-3 flex items-center gap-3">
                        <img
                          src={catImagePreview}
                          alt="Category preview"
                          className="w-14 h-14 rounded-lg object-contain bg-white border border-gray-200 p-1 flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-gray-900 truncate">
                            {catImageFile?.name || (editingCategory ? 'Current Category Photo' : 'Selected Image')}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {catImageFile
                              ? `${(catImageFile.size / 1024).toFixed(1)} KB`
                              : editingCategory
                              ? 'Click X to replace photo'
                              : 'Ready for upload'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={removeCatImage}
                          className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove image"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div
                          onClick={() => catFileInputRef.current?.click()}
                          className="border-2 border-dashed border-gray-300 hover:border-emerald-500 rounded-xl p-4 text-center cursor-pointer bg-gray-50/50 hover:bg-emerald-50/10 transition-all group"
                        >
                          <input
                            ref={catFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleCatFileChange}
                            className="hidden"
                          />
                          <UploadCloud className="w-8 h-8 text-gray-400 group-hover:text-emerald-600 mx-auto mb-1 transition-colors" />
                          <p className="text-xs font-semibold text-gray-700">
                            Click to upload category image
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            PNG, JPG, WEBP up to 5MB
                          </p>
                        </div>
                        {editingCategory?.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setCatImagePreview(editingCategory.imageUrl)}
                            className="text-[11px] font-medium text-emerald-600 hover:underline cursor-pointer"
                          >
                            Restore current photo
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <input
                      type="url"
                      placeholder="https://example.com/category-image.png"
                      value={newCatImageUrl}
                      onChange={e => setNewCatImageUrl(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    {newCatImageUrl && (
                      <div className="mt-2 flex items-center gap-2">
                        <img
                          src={newCatImageUrl}
                          alt="URL preview"
                          className="w-10 h-10 object-contain rounded border border-gray-200 bg-white p-0.5"
                          onError={e => {
                            (e.currentTarget as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
                          }}
                        />
                        <span className="text-[11px] text-gray-500">Image URL Preview</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isUploadingCatImage}
                  onClick={closeCatModal}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploadingCatImage}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg shadow-sm cursor-pointer"
                >
                  {isUploadingCatImage ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {editingCategory ? 'Updating...' : 'Uploading & Saving...'}
                    </>
                  ) : (
                    editingCategory ? 'Update Category' : 'Save Category'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          MODAL: Create / Edit Product with Image Upload
         ══════════════════════════════════════════════════════════ */}
      {isCreateProdModalOpen && selectedCategory && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xl font-bold text-gray-900">
                {editingProduct ? 'Update Product' : 'Add Product to Collection'}
              </h3>
              <button
                type="button"
                onClick={closeProdModal}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-4">
              {editingProduct ? 'Updating product under category: ' : 'Adding new product under category: '}
              <strong className="text-emerald-700 capitalize">{selectedCategory.name}</strong>
            </p>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Aashirvaad Shudh Chakki Atta 5kg"
                  value={newProdName}
                  onChange={e => setNewProdName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Suggested Price (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={newProdPrice}
                    onChange={e => setNewProdPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1, 500, 2"
                    value={newProdQuantity}
                    onChange={e => setNewProdQuantity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Unit *
                  </label>
                  <select
                    value={newProdUnit}
                    onChange={e => setNewProdUnit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    {!['kg', 'gm', 'liter', 'ml', 'pack', 'piece', 'dozen'].includes(newProdUnit) && newProdUnit && (
                      <option value={newProdUnit}>{newProdUnit}</option>
                    )}
                    <option value="kg">kg</option>
                    <option value="gm">gm</option>
                    <option value="liter">liter</option>
                    <option value="ml">ml</option>
                    <option value="pack">pack</option>
                    <option value="piece">piece</option>
                    <option value="dozen">dozen</option>
                  </select>
                </div>
              </div>

              {/* Product Image Upload Dropzone */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-gray-700">
                    Product Image
                  </label>
                  <button
                    type="button"
                    onClick={() => setProdUseUrlMode(!prodUseUrlMode)}
                    className="text-[11px] font-medium text-emerald-600 hover:underline cursor-pointer"
                  >
                    {prodUseUrlMode ? 'Switch to File Upload' : 'Or paste Image URL'}
                  </button>
                </div>

                {!prodUseUrlMode ? (
                  <div>
                    {prodImagePreview ? (
                      <div className="relative rounded-xl border border-emerald-200 bg-emerald-50/30 p-3 flex items-center gap-3">
                        <img
                          src={prodImagePreview}
                          alt="Product preview"
                          className="w-14 h-14 rounded-lg object-contain bg-white border border-gray-200 p-1 flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-gray-900 truncate">
                            {prodImageFile?.name || (editingProduct ? 'Current Product Photo' : 'Selected Image')}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {prodImageFile
                              ? `${(prodImageFile.size / 1024).toFixed(1)} KB`
                              : editingProduct
                              ? 'Click X to replace photo'
                              : 'Ready for upload'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={removeProdImage}
                          className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove image"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div
                          onClick={() => prodFileInputRef.current?.click()}
                          className="border-2 border-dashed border-gray-300 hover:border-emerald-500 rounded-xl p-4 text-center cursor-pointer bg-gray-50/50 hover:bg-emerald-50/10 transition-all group"
                        >
                          <input
                            ref={prodFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleProdFileChange}
                            className="hidden"
                          />
                          <UploadCloud className="w-8 h-8 text-gray-400 group-hover:text-emerald-600 mx-auto mb-1 transition-colors" />
                          <p className="text-xs font-semibold text-gray-700">
                            Click to upload product image
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            PNG, JPG, WEBP up to 5MB
                          </p>
                        </div>
                        {editingProduct?.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setProdImagePreview(editingProduct.imageUrl)}
                            className="text-[11px] font-medium text-emerald-600 hover:underline cursor-pointer"
                          >
                            Restore current photo
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <input
                      type="url"
                      placeholder="https://example.com/product.jpg"
                      value={newProdImageUrl}
                      onChange={e => setNewProdImageUrl(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    {newProdImageUrl && (
                      <div className="mt-2 flex items-center gap-2">
                        <img
                          src={newProdImageUrl}
                          alt="URL preview"
                          className="w-10 h-10 object-contain rounded border border-gray-200 bg-white p-0.5"
                          onError={e => {
                            (e.currentTarget as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
                          }}
                        />
                        <span className="text-[11px] text-gray-500">Image URL Preview</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Short description or packaging details..."
                  value={newProdDescription}
                  onChange={e => setNewProdDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="prodPacketCheck"
                  checked={newProdIsPacket}
                  onChange={e => setNewProdIsPacket(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                <label htmlFor="prodPacketCheck" className="text-xs text-gray-700 font-medium cursor-pointer">
                  Packaged / Branded Packet Item
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isUploadingProdImage}
                  onClick={closeProdModal}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploadingProdImage}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg shadow-sm cursor-pointer"
                >
                  {isUploadingProdImage ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {editingProduct ? 'Updating...' : 'Uploading & Adding...'}
                    </>
                  ) : (
                    editingProduct ? 'Update Product' : 'Add Product'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterCatalogueManager;
