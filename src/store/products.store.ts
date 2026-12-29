import { create } from "zustand";
import {
  archiveProduct,
  createProduct,
  listProducts,
  updateProduct,
} from "@/database/products.repository";
import type { Product, ProductInput, ProductUpdateInput } from "@/types/domain";

type ProductsState = {
  products: Product[];
  isLoading: boolean;
  error: string | null;
  load: (
    shopId: string,
    options?: { query?: string; categoryId?: string; lowStockOnly?: boolean },
  ) => Promise<void>;
  add: (shopId: string, input: ProductInput) => Promise<Product>;
  edit: (
    shopId: string,
    id: string,
    input: ProductUpdateInput,
  ) => Promise<Product>;
  archive: (shopId: string, id: string) => Promise<void>;
};

export const useProductsStore = create<ProductsState>((set, get) => ({
  products: [],
  isLoading: false,
  error: null,
  load: async (shopId, options) => {
    set({ isLoading: true, error: null });
    try {
      const products = await listProducts(shopId, options);
      set({ products, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error:
          error instanceof Error ? error.message : "Unable to load products.",
      });
      throw error;
    }
  },
  add: async (shopId, input) => {
    const product = await createProduct(shopId, input);
    await get().load(shopId);
    return product;
  },
  edit: async (shopId, id, input) => {
    const product = await updateProduct(shopId, id, input);
    await get().load(shopId);
    return product;
  },
  archive: async (shopId, id) => {
    await archiveProduct(shopId, id);
    await get().load(shopId);
  },
}));
