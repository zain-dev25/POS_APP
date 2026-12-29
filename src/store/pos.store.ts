import { create } from "zustand";
import type { PaymentMethod, Product } from "@/types/domain";

type CartLine = { productId: string; quantity: number };

type PosState = {
  lines: CartLine[];
  discount: number;
  paymentMethod: PaymentMethod;
  addProduct: (product: Product) => void;
  changeQuantity: (
    productId: string,
    delta: number,
    stockLimit: number,
  ) => void;
  setDiscount: (discount: number) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  clear: () => void;
};

export const usePosStore = create<PosState>((set) => ({
  lines: [],
  discount: 0,
  paymentMethod: "cash",
  addProduct: (product) =>
    set((state) => {
      const line = state.lines.find((item) => item.productId === product.id);
      if ((line?.quantity ?? 0) >= product.quantity) return state;
      return {
        lines: line
          ? state.lines.map((item) =>
              item.productId === product.id
                ? { ...item, quantity: item.quantity + 1 }
                : item,
            )
          : [...state.lines, { productId: product.id, quantity: 1 }],
      };
    }),
  changeQuantity: (productId, delta, stockLimit) =>
    set((state) => {
      const line = state.lines.find((item) => item.productId === productId);
      if (!line) return state;
      const next = line.quantity + delta;
      if (next > stockLimit) return state;
      return {
        lines:
          next <= 0
            ? state.lines.filter((item) => item.productId !== productId)
            : state.lines.map((item) =>
                item.productId === productId
                  ? { ...item, quantity: next }
                  : item,
              ),
      };
    }),
  setDiscount: (discount) =>
    set({ discount: Number.isFinite(discount) ? Math.max(0, discount) : 0 }),
  setPaymentMethod: (paymentMethod) => set({ paymentMethod }),
  clear: () => set({ lines: [], discount: 0, paymentMethod: "cash" }),
}));
