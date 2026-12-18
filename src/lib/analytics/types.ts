export const analyticsKinds = ["page_view", "product_view", "cart_add", "checkout_start"] as const;
export type AnalyticsKind = typeof analyticsKinds[number];

export interface AnalyticsDay {
  day: string;
  pageViews: number;
  visits: number;
  paidOrders: number;
}

export interface AnalyticsReport {
  pageViews: number;
  visits: number;
  productViews: number;
  cartAdds: number;
  checkoutStarts: number;
  paidOrders: number;
  convertedVisits: number;
  days: AnalyticsDay[];
}
