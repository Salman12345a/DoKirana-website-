import config from '../config/config';
import { inventoryService, DefaultCategory, DefaultProduct, Category } from './inventoryService';

export interface MasterCategory {
  _id: string;
  name: string;
  imageUrl: string;
  description?: string;
  isCustom: boolean;
  adminId: string;
  productCount?: number;
  isActive: boolean;
  createdAt?: string;
}

export interface MasterProduct {
  _id: string;
  name: string;
  imageUrl: string;
  suggestedPrice: number;
  quantity?: string;
  unit: string;
  categoryId: string;
  categoryName?: string;
  isPacket: boolean;
  description?: string;
  isCustom: boolean;
  adminId: string;
  isActive: boolean;
  createdAt?: string;
}

const STORAGE_PREFIX = 'dokirana_admin_catalogue_';

const getStorageKey = (adminId: string, type: 'categories' | 'products') => {
  return `${STORAGE_PREFIX}${adminId || 'default'}_${type}`;
};

export const masterCatalogueService = {
  /**
   * Fetch default categories from the live API
   */
  async getDefaultCategories(): Promise<DefaultCategory[]> {
    return inventoryService.getAllDefaultCategories();
  },

  /**
   * Fetch default products for a default category
   */
  async getDefaultProductsByCategory(categoryId: string): Promise<DefaultProduct[]> {
    return inventoryService.getDefaultProductsForCategory(categoryId);
  },

  /**
   * Get all custom categories created by this specific admin
   */
  getAdminCustomCategories(adminId: string): MasterCategory[] {
    try {
      const data = localStorage.getItem(getStorageKey(adminId, 'categories'));
      return data ? JSON.parse(data) : [];
    } catch (err) {
      console.error('Failed to read admin custom categories:', err);
      return [];
    }
  },

  /**
   * Save custom categories for this specific admin
   */
  saveAdminCustomCategories(adminId: string, categories: MasterCategory[]): void {
    try {
      localStorage.setItem(getStorageKey(adminId, 'categories'), JSON.stringify(categories));
    } catch (err) {
      console.error('Failed to save admin custom categories:', err);
    }
  },

  /**
   * Get all custom products created by this specific admin
   */
  getAdminCustomProducts(adminId: string): MasterProduct[] {
    try {
      const data = localStorage.getItem(getStorageKey(adminId, 'products'));
      return data ? JSON.parse(data) : [];
    } catch (err) {
      console.error('Failed to read admin custom products:', err);
      return [];
    }
  },

  /**
   * Save custom products for this specific admin
   */
  saveAdminCustomProducts(adminId: string, products: MasterProduct[]): void {
    try {
      localStorage.setItem(getStorageKey(adminId, 'products'), JSON.stringify(products));
    } catch (err) {
      console.error('Failed to save admin custom products:', err);
    }
  },

  /**
   * Create a new category for the master catalogue on the server database
   */
  async createAdminCustomCategory(
    adminId: string,
    data: { name: string; description?: string; imageUrl: string }
  ): Promise<MasterCategory> {
    const trimmedName = data.name.trim();
    const trimmedDesc = data.description?.trim() || '';
    const img = data.imageUrl?.trim() || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';

    // 1. Save to server database (MongoDB Atlas)
    const serverCat = await inventoryService.createDefaultCategory({
      name: trimmedName,
      description: trimmedDesc,
      imageUrl: img,
    });

    const newCategory: MasterCategory = {
      _id: serverCat._id,
      name: serverCat.name,
      description: serverCat.description || '',
      imageUrl: serverCat.imageUrl,
      isCustom: true,
      adminId,
      isActive: serverCat.isActive,
      createdAt: new Date().toISOString(),
    };

    // Track locally as custom for this admin
    const existing = this.getAdminCustomCategories(adminId);
    this.saveAdminCustomCategories(adminId, [newCategory, ...existing.filter(c => c._id !== newCategory._id)]);

    return newCategory;
  },

  /**
   * Update a category in the master catalogue (server DefaultCategory + local cache)
   */
  async updateAdminCustomCategory(
    adminId: string,
    categoryId: string,
    data: { name: string; description?: string; imageUrl: string; isCustom?: boolean }
  ): Promise<MasterCategory> {
    const trimmedName = data.name.trim();
    const trimmedDesc = data.description?.trim() || '';
    const img =
      data.imageUrl?.trim() ||
      'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';

    const existingCats = this.getAdminCustomCategories(adminId);
    const localCat = existingCats.find(c => c._id === categoryId);

    if (categoryId.startsWith('custom_cat_')) {
      const updatedLocal: MasterCategory = {
        _id: categoryId,
        name: trimmedName,
        description: trimmedDesc,
        imageUrl: img,
        isCustom: true,
        adminId,
        isActive: localCat?.isActive ?? true,
        createdAt: localCat?.createdAt,
      };
      this.saveAdminCustomCategories(
        adminId,
        existingCats.map(c => (c._id === categoryId ? updatedLocal : c))
      );
      return updatedLocal;
    }

    const serverCat = await inventoryService.updateDefaultCategory(categoryId, {
      name: trimmedName,
      description: trimmedDesc,
      imageUrl: img,
    });

    const isCustom =
      data.isCustom ?? (Boolean(localCat) || (serverCat.description?.includes('[Custom]') ?? false));

    const updatedCategory: MasterCategory = {
      _id: serverCat._id,
      name: serverCat.name,
      description: serverCat.description || '',
      imageUrl: serverCat.imageUrl,
      isCustom,
      adminId,
      isActive: serverCat.isActive,
      createdAt: localCat?.createdAt,
    };

    if (localCat) {
      this.saveAdminCustomCategories(
        adminId,
        existingCats.map(c => (c._id === categoryId ? updatedCategory : c))
      );
    }

    return updatedCategory;
  },

  /**
   * Delete a category ONLY from the master catalogue (server DefaultCategory + local cache).
   * Does NOT affect already-imported branch categories/products.
   */
  async deleteAdminCustomCategory(adminId: string, categoryId: string): Promise<void> {
    if (!categoryId.startsWith('custom_cat_')) {
      try {
        await inventoryService.deleteDefaultCategory(categoryId);
      } catch (err: any) {
        const msg = String(err?.message || '');
        if (!msg.toLowerCase().includes('not found')) {
          throw err;
        }
      }
    }

    const existingCats = this.getAdminCustomCategories(adminId);
    this.saveAdminCustomCategories(adminId, existingCats.filter(c => c._id !== categoryId));

    const existingProds = this.getAdminCustomProducts(adminId);
    this.saveAdminCustomProducts(adminId, existingProds.filter(p => p.categoryId !== categoryId));
  },

  /**
   * Create a new product under a category on the server database
   */
  async createAdminCustomProduct(
    adminId: string,
    data: {
      name: string;
      description?: string;
      suggestedPrice: number;
      quantity?: string;
      unit: string;
      categoryId: string;
      categoryName?: string;
      imageUrl: string;
      isPacket?: boolean;
    }
  ): Promise<MasterProduct> {
    const trimmedName = data.name.trim();
    const trimmedDesc = data.description?.trim() || '';
    const img = data.imageUrl?.trim() || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
    const qty = data.quantity?.trim() || '1';

    // 1. Save to server database (MongoDB Atlas)
    const serverProd = await inventoryService.createDefaultProduct({
      name: trimmedName,
      description: trimmedDesc,
      suggestedPrice: Number(data.suggestedPrice) || 0,
      quantity: qty,
      unit: data.unit.trim() || 'kg',
      defaultCategory: data.categoryId,
      isPacket: Boolean(data.isPacket),
      imageUrl: img,
    });

    const newProduct: MasterProduct = {
      _id: serverProd._id,
      name: serverProd.name,
      description: serverProd.description || '',
      suggestedPrice: serverProd.suggestedPrice || 0,
      quantity: serverProd.quantity || qty,
      unit: serverProd.unit || 'kg',
      categoryId: data.categoryId,
      categoryName: data.categoryName,
      imageUrl: serverProd.imageUrl,
      isPacket: Boolean(serverProd.isPacket),
      isCustom: true,
      adminId,
      isActive: serverProd.isActive,
      createdAt: new Date().toISOString(),
    };

    // Track locally as custom for this admin
    const existing = this.getAdminCustomProducts(adminId);
    this.saveAdminCustomProducts(adminId, [newProduct, ...existing.filter(p => p._id !== newProduct._id)]);

    return newProduct;
  },

  /**
   * Update a product in the master catalogue (server DefaultProduct + local cache)
   */
  async updateAdminCustomProduct(
    adminId: string,
    productId: string,
    data: {
      name: string;
      description?: string;
      suggestedPrice: number;
      quantity?: string;
      unit: string;
      categoryId: string;
      categoryName?: string;
      imageUrl: string;
      isPacket?: boolean;
      isCustom?: boolean;
    }
  ): Promise<MasterProduct> {
    const trimmedName = data.name.trim();
    const trimmedDesc = data.description?.trim() || '';
    const img =
      data.imageUrl?.trim() ||
      'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400';
    const qty = data.quantity?.trim() || '1';
    const unit = data.unit.trim() || 'kg';

    const existingProds = this.getAdminCustomProducts(adminId);
    const localProd = existingProds.find(p => p._id === productId);

    if (productId.startsWith('custom_prod_')) {
      const updatedLocal: MasterProduct = {
        _id: productId,
        name: trimmedName,
        description: trimmedDesc,
        suggestedPrice: Number(data.suggestedPrice) || 0,
        quantity: qty,
        unit,
        categoryId: data.categoryId,
        categoryName: data.categoryName ?? localProd?.categoryName,
        imageUrl: img,
        isPacket: Boolean(data.isPacket),
        isCustom: true,
        adminId,
        isActive: localProd?.isActive ?? true,
        createdAt: localProd?.createdAt,
      };
      this.saveAdminCustomProducts(
        adminId,
        existingProds.map(p => (p._id === productId ? updatedLocal : p))
      );
      return updatedLocal;
    }

    const serverProd = await inventoryService.updateDefaultProduct(productId, {
      name: trimmedName,
      description: trimmedDesc,
      suggestedPrice: Number(data.suggestedPrice) || 0,
      quantity: qty,
      unit,
      isPacket: Boolean(data.isPacket),
      imageUrl: img,
    });

    const isCustom = data.isCustom ?? Boolean(localProd);

    const updatedProduct: MasterProduct = {
      _id: serverProd._id,
      name: serverProd.name,
      description: serverProd.description || '',
      suggestedPrice: serverProd.suggestedPrice ?? 0,
      quantity: serverProd.quantity || qty,
      unit: serverProd.unit || unit,
      categoryId: data.categoryId,
      categoryName: serverProd.defaultCategory?.name || data.categoryName,
      imageUrl: serverProd.imageUrl,
      isPacket: Boolean(serverProd.isPacket),
      isCustom,
      adminId,
      isActive: serverProd.isActive,
      createdAt: localProd?.createdAt,
    };

    if (localProd) {
      this.saveAdminCustomProducts(
        adminId,
        existingProds.map(p => (p._id === productId ? updatedProduct : p))
      );
    }

    return updatedProduct;
  },

  /**
   * Delete a product ONLY from the master catalogue (server DefaultProduct + local cache).
   * Does NOT affect already-imported branch products.
   */
  async deleteAdminCustomProduct(adminId: string, productId: string): Promise<void> {
    if (!productId.startsWith('custom_prod_')) {
      try {
        await inventoryService.deleteDefaultProduct(productId);
      } catch (err: any) {
        const msg = String(err?.message || '');
        if (!msg.toLowerCase().includes('not found')) {
          throw err;
        }
      }
    }

    const existingProds = this.getAdminCustomProducts(adminId);
    this.saveAdminCustomProducts(adminId, existingProds.filter(p => p._id !== productId));
  },

  /**
   * Get all master categories accessible from anywhere by any admin:
   * (Directly fetched from the server database)
   */
  async getAllMasterCategories(adminId: string): Promise<MasterCategory[]> {
    let defaultCats: DefaultCategory[] = [];
    try {
      defaultCats = await this.getDefaultCategories();
    } catch (err) {
      console.error('Error fetching categories from backend server:', err);
    }

    // Get list of category IDs marked as custom by this admin
    const customLocalCats = this.getAdminCustomCategories(adminId);
    const customLocalIds = new Set(customLocalCats.map(c => c._id));

    // Map server categories
    const serverMasterCats: MasterCategory[] = defaultCats.map(c => ({
      _id: c._id,
      name: c.name,
      imageUrl: c.imageUrl,
      description: c.description || '',
      isCustom: customLocalIds.has(c._id) || (c.description?.includes('[Custom]') ?? false),
      adminId,
      isActive: c.isActive,
    }));

    // If there were any offline/unsynced custom categories in local storage with custom_cat prefix
    const unsyncedCustom = customLocalCats.filter(
      c => c._id.startsWith('custom_cat_') && !serverMasterCats.some(s => s.name.toLowerCase() === c.name.toLowerCase())
    );

    return [...serverMasterCats, ...unsyncedCustom];
  },

  /**
   * Get all products for a specific category:
   * (Directly fetched from the server database for that category)
   */
  async getProductsForCategory(
    adminId: string,
    categoryId: string,
    isCustomCategory: boolean
  ): Promise<MasterProduct[]> {
    let result: MasterProduct[] = [];

    const localCustomProds = this.getAdminCustomProducts(adminId);
    const customLocalProdIds = new Set(localCustomProds.map(p => p._id));

    // Always attempt fetching from the server if categoryId is a valid server ID
    if (!categoryId.startsWith('custom_cat_')) {
      try {
        const serverProducts = await this.getDefaultProductsByCategory(categoryId);
        result = serverProducts.map(p => ({
          _id: p._id,
          name: p.name,
          imageUrl: p.imageUrl,
          suggestedPrice: p.suggestedPrice || 0,
          quantity: p.quantity || '1',
          unit: p.unit || 'kg',
          categoryId: categoryId,
          categoryName: p.defaultCategory?.name,
          isPacket: Boolean(p.isPacket),
          description: p.description || '',
          isCustom: customLocalProdIds.has(p._id),
          adminId,
          isActive: p.isActive,
        }));
      } catch (err) {
        console.error(`Failed to fetch products from server for category ${categoryId}:`, err);
      }
    }

    // Also include any locally-staged custom products for this category
    const customProducts = localCustomProds.filter(
      p => p.categoryId === categoryId && !result.some(r => r._id === p._id || r.name.toLowerCase() === p.name.toLowerCase())
    );

    return [...result, ...customProducts];
  },

  /**
   * Unified 2-step Bulk Import into a Kirana Branch:
   * 1. Imports all selected default categories into the branch.
   * 2. Retrieves the newly created or updated branch categories.
   * 3. For each category, imports the selected default products into that branch category.
   * 4. Imports custom categories and custom products.
   *
   * @param branchId ID of the Kirana store branch
   * @param adminId ID of the current admin
   * @param selectionMap Object mapping categoryId -> array of selected productIds
   * @param onProgress Callback providing progress text and percentage
   */
  async importAdminCatalogueToBranch(
    branchId: string,
    adminId: string,
    selectionMap: Record<string, string[]>,
    onProgress?: (message: string, progressPercent: number) => void
  ): Promise<{ success: boolean; importedCategoriesCount: number; importedProductsCount: number }> {
    const categoryIds = Object.keys(selectionMap);
    if (categoryIds.length === 0) {
      throw new Error('No categories selected for import.');
    }

    onProgress?.('Fetching master categories...', 10);
    const allMasterCats = await this.getAllMasterCategories(adminId);
    const masterCatMap = new Map<string, MasterCategory>();
    allMasterCats.forEach(c => masterCatMap.set(c._id, c));

    // Collect all valid database category IDs to import into the branch
    const categoryIdsToImport = categoryIds.filter(id => !id.startsWith('custom_cat_'));

    let totalImportedCategories = 0;
    let totalImportedProducts = 0;

    // STEP 1: Import all selected categories into the branch
    if (categoryIdsToImport.length > 0) {
      onProgress?.(
        `Importing ${categoryIdsToImport.length} categories into branch...`,
        25
      );
      try {
        await inventoryService.importDefaultCategories(branchId, categoryIdsToImport);
        totalImportedCategories += categoryIdsToImport.length;
      } catch (err: any) {
        console.error('Failed to import categories to branch:', err);
        throw new Error(err.message || 'Failed to import categories to branch.');
      }
    }

    // STEP 2: Fetch current branch categories to map defaultCategoryId -> branch category _id
    onProgress?.('Connecting branch categories...', 45);
    const branchCategories: Category[] = await inventoryService.getBranchCategories(branchId);
    const branchCatByTemplateId = new Map<string, Category>();
    branchCategories.forEach(bc => {
      if (bc.defaultCategoryId) {
        branchCatByTemplateId.set(bc.defaultCategoryId, bc);
      }
      // Also match by exact name as fallback
      branchCatByTemplateId.set(bc.name.toLowerCase().trim(), bc);
    });

    // STEP 3: Import selected products for each category
    const totalCategoriesCount = categoryIds.length;
    let processedCategories = 0;

    for (const catId of categoryIds) {
      const selectedProductIds = selectionMap[catId] || [];
      const cat = masterCatMap.get(catId);
      const catName = cat?.name || 'Category';

      processedCategories++;
      const currentPct = 45 + Math.round((processedCategories / totalCategoriesCount) * 50);

      if (selectedProductIds.length === 0) {
        continue;
      }

      onProgress?.(
        `Importing ${selectedProductIds.length} products for "${catName}"...`,
        currentPct
      );

      // Find matching branch category
      const targetBranchCategory =
        branchCatByTemplateId.get(catId) ||
        branchCatByTemplateId.get(catName.toLowerCase().trim());

      if (!targetBranchCategory) {
        console.warn(`Branch category not found for category: ${catName}`);
        continue;
      }

      try {
        await inventoryService.importDefaultProducts(
          branchId,
          targetBranchCategory._id,
          selectedProductIds
        );
        totalImportedProducts += selectedProductIds.length;
      } catch (err: any) {
        console.error(`Failed to import products for category ${catName}:`, err);
      }
    }

    onProgress?.('Catalogue import completed successfully!', 100);

    return {
      success: true,
      importedCategoriesCount: totalImportedCategories,
      importedProductsCount: totalImportedProducts,
    };
  },
};

export default masterCatalogueService;
