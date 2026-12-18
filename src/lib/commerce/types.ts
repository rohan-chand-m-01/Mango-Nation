export interface CartItemInput {
  variantId: string;
  productSlug: string;
  name: string;
  weight: string;
  price: number;
  image: string;
  available: number;
}

export interface CartItem extends CartItemInput { quantity: number }
export interface LineRequest { variantId: string; quantity: number }
export type Delivery = "standard" | "express";
export type Method = "sandbox" | "razorpay" | "cod";
export interface DeliverySettings {
  standardPaise: number;
  expressPaise: number;
  freeAbovePaise: number;
  expressEnabled: boolean;
  codEnabled: boolean;
  pinPrefixes: string[];
}
export interface Quote {
  lines: CartItem[];
  subtotalPaise: number;
  shippingPaise: number;
  discountPaise: number;
  totalPaise: number;
  settings: DeliverySettings;
  mode: "sandbox" | "razorpay";
}
export interface Address {
  name: string;
  email: string;
  phone: string;
  address: string;
  locality: string;
  city: string;
  state: string;
  pin: string;
}
export interface Receipt {
  id: string;
  created_at: string;
  status: string;
  payment_method: Method;
  total_paise: number;
  shipping_paise: number;
  discount_paise: number;
  order_items: { product_name: string; weight: string; quantity: number; unit_price_paise: number }[];
}
export const money = (paise: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
}).format(paise / 100);
