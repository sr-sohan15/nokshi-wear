export type ProductCategory = 'men' | 'women' | 'kids' | 'accessories';

export type ProductSize = {
  s: string;
  stock: number;
};

export type Product = {
  _id: string;
  name: string;
  nameBn: string;
  price: number;
  oldPrice?: number;
  category: ProductCategory;
  stock: number;
  info: string;
  infoEn?: string;
  img?: string;
  images?: string[];
  color: string;
  tags?: string[];
  sizes?: ProductSize[];
  isFeatured?: boolean;
  isActive?: boolean;
  soldCount?: number;
  avgRating?: number;
  reviewCount?: number;
  related?: Product[];
  createdAt?: string;
  updatedAt?: string;
};

export type DeliveryZone = 'dhaka' | 'outside';

export type User = {
  id: string;
  name: string;
  role: 'user' | 'admin';
  email?: string;
  phone?: string;
  address?: string;
  zone?: DeliveryZone;
};

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export type PaymentMethod = 'cod' | 'bkash' | 'nagad';

export type OrderStatusLog = {
  status: OrderStatus;
  at: string;
  note?: string;
};

export type OrderItem = {
  id?: string;
  product?: string;
  productId?: string;
  name: string;
  nameBn?: string;
  qty: number;
  size?: string;
  price: number;
  img?: string;
};

export type Order = {
  _id: string;
  id?: string;
  user?: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
  zone?: DeliveryZone | string;
  note?: string;
  subtotal?: number;
  delivery: number;
  discount?: number;
  coupon?: string;
  total: number;
  pay: PaymentMethod | string;
  paymentMethod?: PaymentMethod | string;
  trx?: string;
  status: OrderStatus | string;
  statusHistory?: OrderStatusLog[];
  risk?: {
    score: number;
    reasons: string[];
  };
  items: OrderItem[];
  createdAt?: string;
  updatedAt?: string;
};

export type Review = {
  _id: string;
  product?: string;
  productName?: string;
  productImg?: string;
  uname: string;
  rating: number;
  body: string;
  ok: boolean;
  adminReply?: string;
  verifiedBuyer?: boolean;
  isMine?: boolean;
  createdAt: string;
};

export type ReviewStats = {
  avg: number;
  total: number;
  breakdown: Record<number, number>;
};

export type CouponOffer = {
  _id?: string;
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrder: number;
  maxDiscount?: number;
  maxUses?: number;
  uses?: number;
  expires?: string | null;
  active?: boolean;
};

export type StoreSettings = {
  brandName: string;
  siteUrl?: string;
  appIconUrl?: string;
  loginBgUrl?: string;
  insideDhakaFee: number;
  outsideDhakaFee: number;
  freeDeliveryAbove: number;
  exchangeDays: number;
  bkashNumber: string;
  nagadNumber: string;
  supportPhone: string;
  whatsappNumber: string;
  supportEmail: string;
  addressBn: string;
  addressEn: string;
  careOpenHour?: number;
  careCloseHour?: number;
  bannerText: string;
  bannerTextBn: string;
  bannerActive: boolean;
  returnPolicyBn?: string;
  returnPolicyEn?: string;
  privacyPolicyBn?: string;
  privacyPolicyEn?: string;
};

export const money = (n: number, lang: 'bn' | 'en' = 'bn'): string => {
  const num = Number(n);
  if (!Number.isFinite(num)) return lang === 'bn' ? '৳০' : '৳0';
  return '৳' + Math.round(num).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US');
};