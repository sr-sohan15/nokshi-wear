export type ProductSize = {
  s: string;
  stock: number;
};

export type Product = {
  _id: string;
  name: string;
  nameBn: string;
  price: number;
  category: 'men' | 'women' | 'kids';
  stock: number;
  info: string;
  img?: string;
  color: string;
  infoEn?: string;
  tags?: string[];
  sizes?: ProductSize[];
  images?: string[];
};

export type User = {
  id: string;
  name: string;
  role: 'user' | 'admin';
  email?: string;
};

export type OrderItem = {
  id?: string;
  productId?: string;
  _id?: string;
  name: string;
  nameBn?: string;
  qty: number;
  size?: string;
  price?: number;
};

export type Order = {
  _id: string;
  name: string;
  phone: string;
  address: string;
  total: number;
  pay: string;
  trx?: string;
  status: string;
  zone?: 'dhaka' | 'outside' | string;
  risk?: { score: number; reasons: string[] };
  items?: OrderItem[];
  delivery?: number;
  createdAt?: string;
  updatedAt?: string;
};

export const money = (n: number): string => {
  const num = Number(n);
  if (!Number.isFinite(num)) return '৳০';
  return '৳' + num.toLocaleString('bn-BD');
};