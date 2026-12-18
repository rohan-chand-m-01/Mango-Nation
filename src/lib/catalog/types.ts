export type Fiber = 'Smooth' | 'Light fibre' | 'Fibrous';
export type Texture = 'Creamy' | 'Firm' | 'Juicy';
export type IntendedUse = 'Eating fresh' | 'Shakes' | 'Desserts' | 'Pickles' | 'Gifting';

export interface Variant {
  id: string;
  weightGrams: number;
  label: string;
  pricePaise: number;
  regularPricePaise?: number | null;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  variety: string;
  origin: string;
  region: string;
  flavor: string;
  description: string;
  image: string;
  images: string[];
  sweetness: number;
  tanginess: number;
  fiber: Fiber;
  texture: Texture;
  uses: IntendedUse[];
  seasonMonths: number[];
  variants: Variant[];
  featured: boolean;
  storage: string;
  ripening: string;
}

export interface ProductReview {
  id: string;
  rating: number;
  body: string;
  created_at: string;
}
