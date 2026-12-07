import rawWinterProducts from '../../server/src/data/winter-products.json';
import { Product, ProductSize } from './types';

type RawWinterItem = {
  name: string;
  nameBn: string;
  price: number;
  category: 'men' | 'women' | 'kids';
  stock?: number;
  sizes?: ProductSize[];
  info: string;
  infoEn?: string;
  tags?: string[];
  img?: string;
  images?: string[];
  color?: string;
};

const REAL_WINTER_PHOTOS: Record<string, string> = {
  // Women
  'Kashmiri Embroidered Winter Shawl': 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85',
  'Velvet Border Pashmina Shawl': 'https://images.unsplash.com/photo-1583391733956-6c78276477e2?auto=format&fit=crop&w=900&q=85',
  'Handloom Khadi Winter Kurti': 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=85',
  'Wool Blend Mock-Neck Top': 'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=900&q=85',
  'Artisanal Cardigan Sweater': 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85',
  'Nokshi Kantha Winter Stole': 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=85',
  'Cozy Fleece Pullover Tunic': 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=85',
  'Maroon Jacquard Winter Shawl': 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85',
  'Ribbed Turtleneck Knitwear': 'https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?auto=format&fit=crop&w=900&q=85',
  'Gold Zari Winter Wrap': 'https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3?auto=format&fit=crop&w=900&q=85',
  'Handloom Cotton Winter Co-ord': 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=85',
  'Plush Sherpa Winter Jacket': 'https://images.unsplash.com/photo-1548624313-0396c75e4b1a?auto=format&fit=crop&w=900&q=85',
  'Embroidered Wool Poncho': 'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=900&q=85',
  'Brushed Flannel Winter Shirt': 'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=85',
  'Heritage Cable Knit Sweater': 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=85',
  'Silk-Wool Blend Winter Shawl': 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85',
  'Quilted Winter Vest Women': 'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=900&q=85',

  // Men
  'Heavy Khadi Winter Panjabi': 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=85',
  'Charcoal Wool Blend Panjabi': 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85',
  'Plaid Flannel Overshirt': 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85',
  'Olive Quilted Bomber Jacket': 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=900&q=85',
  'Crewneck Merino Blend Sweater': 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85',
  'Heavy Fleece Hoodie Men': 'https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=900&q=85',
  'Embroidered Winter Kabli Set': 'https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=900&q=85',
  'Puffer Hooded Winter Jacket': 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=85',
  'Corduroy Winter Overshirt': 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85',
  "Men's Heritage Wool Shawl": 'https://images.unsplash.com/photo-1520975954732-35dd22299614?auto=format&fit=crop&w=900&q=85',
  'Quarter-Zip Thermal Sweatshirt': 'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?auto=format&fit=crop&w=900&q=85',
  'Brushed Twill Winter Chinos': 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85',
  'Camel Wool Blend Overcoat': 'https://images.unsplash.com/photo-1539533113208-f6df8cc8b543?auto=format&fit=crop&w=900&q=85',
  'Fleece Lined Denim Jacket': 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=900&q=85',
  'Artisanal Khadi Waistcoat': 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=85',
  'Waffle Knit Thermal Tee': 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85',
  'Winter Fleece Jogger Pants': 'https://images.unsplash.com/photo-1552902865-b72c031ac5ea?auto=format&fit=crop&w=900&q=85',
  'V-Neck Knit Pullover Men': 'https://images.unsplash.com/photo-1614975059251-992f11792b9f?auto=format&fit=crop&w=900&q=85',

  // Kids
  'Kids Cozy Knit Sweater': 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=85',
  'Kids Hooded Fleece Jacket': 'https://images.unsplash.com/photo-1503919545889-aef636e10ad4?auto=format&fit=crop&w=900&q=85',
  'Kids Button Cardigan Set': 'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=900&q=85',
  'Kids Winter Puffer Coat': 'https://images.unsplash.com/photo-1514090458221-65bb69cf63e6?auto=format&fit=crop&w=900&q=85',
  'Kids Fleece Sweatshirt Set': 'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=900&q=85',
  'Kids Wool Muffler & Beanie Set': 'https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=900&q=85',
  'Kids Festive Winter Panjabi': 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=900&q=85',
  'Kids Sherpa Zip Hoodie': 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=900&q=85',
  'Kids Cable Knit Pullover': 'https://images.unsplash.com/photo-1471286174890-9c112ffca5b4?auto=format&fit=crop&w=900&q=85',
  'Kids Thermal Lounge Set': 'https://images.unsplash.com/photo-1519457431-44ccd64a579b?auto=format&fit=crop&w=900&q=85',
};

const CATEGORY_DEFAULT_PHOTO: Record<RawWinterItem['category'], string> = {
  women: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85',
  men: 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=85',
  kids: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=85',
};

function isUsableUrl(url?: string): boolean {
  if (!url) return false;
  if (url.includes('res.cloudinary.com/demo/')) return false;
  return url.startsWith('http') || url.startsWith('/');
}

export function resolveProductPhoto(item: {
  name: string;
  category: 'men' | 'women' | 'kids' | string;
  img?: string;
  images?: string[];
}): string {
  if (isUsableUrl(item.img)) return item.img!;
  const validGalleryImg = item.images?.find((u) => isUsableUrl(u));
  if (validGalleryImg) return validGalleryImg;
  const cat = (item.category as 'men' | 'women' | 'kids') || 'women';
  return REAL_WINTER_PHOTOS[item.name] || CATEGORY_DEFAULT_PHOTO[cat] || CATEGORY_DEFAULT_PHOTO.women;
}

function slugifyId(name: string, index: number): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  return `winter-${String(index + 1).padStart(2, '0')}-${base || 'item'}`;
}

function resolveStock(item: RawWinterItem): number {
  if (Array.isArray(item.sizes) && item.sizes.length > 0) {
    return item.sizes.reduce((sum, sz) => sum + Number(sz.stock || 0), 0);
  }
  return Math.max(0, Number(item.stock ?? 0));
}

function normalizeWinterList(items: RawWinterItem[]): Product[] {
  return items.map((item, idx) => {
    const primaryImg = resolveProductPhoto(item);
    const validExtra = (item.images ?? []).filter((u) => isUsableUrl(u));
    const gallery = Array.from(new Set([primaryImg, ...validExtra]));

    return {
      _id: slugifyId(item.name, idx),
      name: item.name,
      nameBn: item.nameBn,
      price: item.price,
      category: item.category,
      stock: resolveStock(item),
      info: item.info,
      infoEn: item.infoEn ?? '',
      tags: Array.from(new Set(['winter', item.category, ...(item.tags ?? [])])),
      sizes: item.sizes ?? [],
      img: primaryImg,
      images: gallery,
      color: item.color ?? '#222222',
    };
  });
}

export const WINTER_DEMO_PRODUCTS: Product[] = normalizeWinterList(
  rawWinterProducts as RawWinterItem[]
);

export const getWinterProductsByCategory = (
  category?: Product['category'] | 'all'
): Product[] => {
  if (!category || category === 'all') return WINTER_DEMO_PRODUCTS;
  return WINTER_DEMO_PRODUCTS.filter((p) => p.category === category);
};