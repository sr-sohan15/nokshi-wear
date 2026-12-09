'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { Product, ProductCategory, money } from '@/lib/types';
import { ActivityEntry, btnGold, btnOutline, btnPrimary, inp } from './types';

interface CatalogTabProps {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  autoOpenForm?: boolean;
  onFormOpened?: () => void;
  reloadData: (silent?: boolean) => Promise<void>;
  exportInventoryCSV: () => void;
  logAction: (action: string, detail: string, level?: ActivityEntry['level']) => void;
  notify: (text: string, type?: 'info' | 'error') => void;
}

const LOOKBOOK_PRESETS: Record<string, string> = {
  women: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=80',
  men: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=80',
  kids: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=80',
  accessories: 'https://images.unsplash.com/photo-1606760227091-3dd870d97f1d?auto=format&fit=crop&w=900&q=80',
};

const VALID_CATEGORIES: ProductCategory[] = ['women', 'men', 'kids', 'accessories'];

function isAllowedImageUrl(url: string): boolean {
  return (
    url.startsWith('https://res.cloudinary.com/') ||
    url.startsWith('https://images.unsplash.com/') ||
    url.startsWith('/')
  );
}

export default function CatalogTab({
  products,
  setProducts,
  autoOpenForm,
  onFormOpened,
  reloadData,
  exportInventoryCSV,
  logAction,
  notify,
}: CatalogTabProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [edit, setEdit] = useState<Product | null>(null);
  const [coverImg, setCoverImg] = useState<string | undefined>();
  const [galleryImgs, setGalleryImgs] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [savingProd, setSavingProd] = useState(false);

  const [prodSearch, setProdSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out' | 'featured' | 'hidden'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    if (autoOpenForm) {
      openCreateProduct();
      onFormOpened?.();
    }
  }, [autoOpenForm, onFormOpened]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (catFilter !== 'all' && (p.category || '').toLowerCase() !== catFilter) return false;
      if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= 3)) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (stockFilter === 'featured' && !p.isFeatured) return false;
      if (stockFilter === 'hidden' && p.isActive !== false) return false;

      const q = prodSearch.trim().toLowerCase();
      if (!q) return true;
      return `${p.name} ${p.nameBn} ${p.category} ${(p.tags ?? []).join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [products, catFilter, stockFilter, prodSearch]);

  function openCreateProduct() {
    setEdit(null);
    setCoverImg(undefined);
    setGalleryImgs([]);
    setImageUrlInput('');
    setShowProductForm(true);
    setTimeout(() => formRef.current?.reset(), 0);
  }

  function openEditProduct(p: Product) {
    setEdit(p);
    const list = p.images?.length ? p.images : p.img ? [p.img] : [];
    setGalleryImgs(list);
    setCoverImg(p.img ?? list[0]);
    setImageUrlInput('');
    setShowProductForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeProductForm() {
    setShowProductForm(false);
    setEdit(null);
    setCoverImg(undefined);
    setGalleryImgs([]);
    setImageUrlInput('');
  }

  function addImageUrl(rawUrl?: string) {
    const clean = (rawUrl ?? imageUrlInput).trim();
    if (!clean) return;
    if (!isAllowedImageUrl(clean)) {
      notify(
        'Cloudinary (res.cloudinary.com), Unsplash (images.unsplash.com) অথবা / লোকাল পাথ দিন',
        'error'
      );
      return;
    }
    setCoverImg((prev) => prev ?? clean);
    setGalleryImgs((prev) => Array.from(new Set([...prev, clean])).slice(0, 6));
    if (!rawUrl) setImageUrlInput('');
    notify('ছবির লিংক গ্যালারিতে যুক্ত হয়েছে ✓');
  }

  function applyCategoryPreset() {
    const form = formRef.current;
    const catVal =
      (form?.elements.namedItem('category') as HTMLSelectElement | null)?.value
        ?.trim()
        .toLowerCase() ||
      edit?.category?.toLowerCase() ||
      'women';
    const presetUrl = LOOKBOOK_PRESETS[catVal] || LOOKBOOK_PRESETS.women;
    addImageUrl(presetUrl);
  }

  function syncStockFromSizes(rawSizes: string) {
    const form = formRef.current;
    if (!form) return;
    const stockEl = form.elements.namedItem('stock') as HTMLInputElement | null;
    if (!stockEl) return;

    const pairs = rawSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!pairs.length) return;

    const total = pairs.reduce((sum, pair) => {
      const qty = Number(pair.split(':')[1]);
      return sum + (Number.isFinite(qty) && qty > 0 ? qty : 0);
    }, 0);

    if (total > 0) {
      stockEl.value = String(total);
    }
  }

  async function duplicateProduct(p: Product) {
    try {
      await api('/products', {
        method: 'POST',
        body: {
          name: `${p.name} (Copy)`,
          nameBn: `${p.nameBn || p.name} (কপি)`,
          price: p.price,
          ...(p.oldPrice ? { oldPrice: p.oldPrice } : {}),
          stock: p.stock,
          category: p.category,
          color: p.color || '#222222',
          info: p.info,
          infoEn: p.infoEn,
          images: p.images ?? (p.img ? [p.img] : []),
          ...(p.img ? { img: p.img } : {}),
          sizes: p.sizes ?? [],
          tags: p.tags ?? [],
          isFeatured: false,
          isActive: true,
        },
      });
      logAction('PRODUCT CLONED', `Duplicated "${p.name}"`);
      notify('পণ্যটি ডুপ্লিকেট করা হয়েছে ✓');
      await reloadData(true);
    } catch (x) {
      notify((x as Error).message, 'error');
    }
  }

  async function quickPatchProduct(
    p: Product,
    patch: { stock?: number; isFeatured?: boolean; isActive?: boolean; price?: number },
    successMsg: string,
    logDetail: string
  ) {
    try {
      const res = await api<{ ok: boolean; product: Product }>(`/products/${p._id}/quick`, {
        method: 'PATCH',
        body: patch,
      });
      setProducts((prev) =>
        prev.map((item) => (item._id === p._id ? { ...item, ...res.product, ...patch } : item))
      );
      logAction('PRODUCT QUICK UPDATE', logDetail);
      notify(successMsg);
    } catch (x) {
      notify((x as Error).message, 'error');
    }
  }

  async function handleBulkStatus(patch: { isActive?: boolean; isFeatured?: boolean }) {
    if (!selectedIds.length) return;
    setBulkBusy(true);
    try {
      const res = await api<{ ok: boolean; modified: number }>('/products/bulk-status', {
        method: 'POST',
        body: { ids: selectedIds, ...patch },
      });
      logAction('BULK UPDATE', `Updated ${res.modified} products`);
      notify(`${res.modified}টি পণ্য আপডেট হয়েছে ✓`);
      setSelectedIds([]);
      await reloadData(true);
    } catch (x) {
      notify((x as Error).message, 'error');
    } finally {
      setBulkBusy(false);
    }
  }

  async function uploadImage(file: File) {
    setUploading(true);
    try {
      const s = await api<{
        cloud: string;
        apiKey: string;
        timestamp: number;
        folder: string;
        signature: string;
      }>('/products/upload/sign');

      const fd = new FormData();
      fd.append('file', file);
      fd.append('api_key', s.apiKey);
      fd.append('timestamp', String(s.timestamp));
      fd.append('folder', s.folder);
      fd.append('signature', s.signature);

      const r = await fetch(`https://api.cloudinary.com/v1_1/${s.cloud}/image/upload`, {
        method: 'POST',
        body: fd,
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error?.message ?? 'Cloudinary আপলোড ব্যর্থ হয়েছে');

      setCoverImg((prev) => prev ?? d.secure_url);
      setGalleryImgs((prev) => Array.from(new Set([...prev, d.secure_url])).slice(0, 6));
      notify('ছবি সফলভাবে আপলোড হয়েছে ✓');
    } catch (x) {
      notify((x as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  }

  function removeGalleryImage(url: string) {
    setGalleryImgs((prev) => {
      const next = prev.filter((item) => item !== url);
      if (coverImg === url) setCoverImg(next[0]);
      return next;
    });
  }

  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const f = Object.fromEntries(new FormData(formEl)) as Record<string, string>;

    const finalImages = (
      galleryImgs.length ? galleryImgs : coverImg ? [coverImg] : edit?.images ?? []
    ).filter(isAllowedImageUrl);

    const parsedSizes = (f.sizes ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => {
        const [a, b] = s.split(':');
        return { s: a.trim().toUpperCase(), stock: Math.max(0, Number(b) || 0) };
      });

    const calculatedStock = parsedSizes.length
      ? parsedSizes.reduce((sum, item) => sum + item.stock, 0)
      : Math.max(0, Number(f.stock) || 0);

    const priceVal = Number(f.price);
    const oldPriceRaw = Number(f.oldPrice);
    const primaryImg = coverImg ?? finalImages[0] ?? edit?.img;

    const body = {
      name: f.name.trim(),
      nameBn: f.nameBn.trim(),
      price: priceVal,
      ...(Number.isFinite(oldPriceRaw) && oldPriceRaw > priceVal ? { oldPrice: oldPriceRaw } : {}),
      stock: calculatedStock,
      category: f.category.trim().toLowerCase(),
      color: /^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : '#222222',
      info: f.info.trim(),
      infoEn: f.infoEn.trim(),
      images: finalImages,
      ...(primaryImg && isAllowedImageUrl(primaryImg) ? { img: primaryImg } : {}),
      sizes: parsedSizes,
      tags: (f.tags ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isFeatured: (formEl.elements.namedItem('isFeatured') as HTMLInputElement | null)?.checked ?? false,
      isActive: (formEl.elements.namedItem('isActive') as HTMLInputElement | null)?.checked ?? true,
    };

    setSavingProd(true);
    try {
      await api(edit ? `/products/${edit._id}` : '/products', {
        method: edit ? 'PUT' : 'POST',
        body,
      });
      logAction(edit ? 'PRODUCT UPDATED' : 'PRODUCT CREATED', `${body.name} (৳${body.price})`);
      notify(edit ? 'ক্যাটালগ আইটেম আপডেট হয়েছে ✓' : 'নতুন পণ্য ক্যাটালগে যুক্ত হয়েছে ✓');
      closeProductForm();
      await reloadData(true);
    } catch (x) {
      notify((x as Error).message, 'error');
    } finally {
      setSavingProd(false);
    }
  }

  async function aiAutoFill() {
    const form = formRef.current;
    if (!form) return;
    const g = (n: string) =>
      form.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;

    setAiBusy(true);
    try {
      const nameVal = (g('name') as HTMLInputElement | null)?.value ?? '';
      if (!nameVal.trim()) {
        notify('আগে ইংরেজি Product Name লিখুন', 'error');
        setAiBusy(false);
        return;
      }

      const d = await api<{
        nameBn: string;
        info: string;
        infoEn: string;
        category: string;
        tags: string[];
        suggestedPrice?: number;
      }>('/auto/product-draft', {
        method: 'POST',
        body: { name: nameVal, img: coverImg ?? edit?.img },
      });

      const nameBnEl = g('nameBn') as HTMLInputElement | null;
      const infoEl = g('info') as HTMLTextAreaElement | null;
      const infoEnEl = g('infoEn') as HTMLTextAreaElement | null;
      const catEl = g('category') as HTMLSelectElement | null;
      const tagsEl = g('tags') as HTMLInputElement | null;
      const priceEl = g('price') as HTMLInputElement | null;

      if (nameBnEl && d.nameBn) nameBnEl.value = d.nameBn;
      if (infoEl && d.info) infoEl.value = d.info;
      if (infoEnEl && d.infoEn) infoEnEl.value = d.infoEn;
      if (catEl && d.category) catEl.value = d.category;
      if (tagsEl && Array.isArray(d.tags)) tagsEl.value = d.tags.join(', ');
      if (priceEl && !priceEl.value && d.suggestedPrice) priceEl.value = String(d.suggestedPrice);

      logAction('GEMINI AI DRAFT', `Generated copy for "${nameVal}"`);
      notify('AI Merchandising Copy প্রস্তুত হয়েছে ✦');
    } catch (x) {
      notify((x as Error).message, 'error');
    } finally {
      setAiBusy(false);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div className="grid gap-5 sm:gap-6">
      <div className="flex flex-col justify-between gap-3 border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.2em]">
            Merchandising Catalog ({filteredProducts.length} / {products.length})
          </h2>
          <p className="text-[11px] text-stone-400">
            ইনলাইন স্টক, হিরো ফিচার্ড টগল, বাল্ক অ্যাকশন, ১-ক্লিক ক্লোন ও AI কপিরাইটিং
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button type="button" onClick={exportInventoryCSV} className={btnOutline}>
            ↓ Stock CSV
          </button>
          {!showProductForm ? (
            <button type="button" onClick={openCreateProduct} className={btnPrimary}>
              + Add Piece
            </button>
          ) : (
            <button type="button" onClick={closeProductForm} className={btnOutline}>
              ← Back to Catalog
            </button>
          )}
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-500/50 bg-amber-500/10 px-4 py-3">
          <span className="text-xs font-bold">
            {selectedIds.length}টি পণ্য নির্বাচিত হয়েছে
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkStatus({ isFeatured: true })}
              className={btnGold}
            >
              ★ Feature Selected
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkStatus({ isActive: true })}
              className={btnOutline}
            >
              Show All
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkStatus({ isActive: false })}
              className={btnOutline}
            >
              Hide Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 py-1 text-xs text-stone-500 hover:text-stone-900 dark:hover:text-white"
            >
              ✕ Clear
            </button>
          </div>
        </div>
      )}

      {showProductForm && (
        <section className="animate-nokshi-up border border-amber-500/40 bg-white p-4 shadow-xl sm:p-6 dark:border-amber-500/30 dark:bg-stone-900">
          <div className="mb-5 flex flex-col justify-between gap-3 border-b border-stone-200 pb-3 sm:flex-row sm:items-center dark:border-stone-800">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-500">
                ATELIER MERCHANDISING STUDIO
              </span>
              <h3 className="text-base font-bold">
                {edit ? `এডিট: ${edit.nameBn || edit.name}` : 'নতুন কালেকশন যুক্ত করুন'}
              </h3>
            </div>
            <button type="button" disabled={aiBusy} onClick={aiAutoFill} className={btnGold}>
              {aiBusy ? 'AI Drafting...' : '✦ Auto-Draft with Gemini AI'}
            </button>
          </div>

          <form
            ref={formRef}
            key={edit?._id ?? 'create-new'}
            onSubmit={saveProduct}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Product Name (English)*
              </label>
              <input
                name="name"
                required
                placeholder="e.g. Royal Dhakai Jamdani Saree"
                defaultValue={edit?.name}
                className={inp}
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                পণ্যের নাম (বাংলা)*
              </label>
              <input
                name="nameBn"
                required
                placeholder="যেমন: রয়্যাল ঢাকাই জামদানি শাড়ি"
                defaultValue={edit?.nameBn}
                className={inp}
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Category*
              </label>
              <select
                name="category"
                required
                defaultValue={edit?.category ?? 'women'}
                className={inp}
              >
                {VALID_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Sale Price (BDT ৳)*
              </label>
              <input
                name="price"
                type="number"
                min={1}
                required
                placeholder="8900"
                defaultValue={edit?.price}
                className={inp}
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Compare-At Old Price (৳ Optional)
              </label>
              <input
                name="oldPrice"
                type="number"
                min={0}
                placeholder="9800"
                defaultValue={edit?.oldPrice}
                className={inp}
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Total Stock Units (Auto-sums Sizes)*
              </label>
              <input
                name="stock"
                type="number"
                min={0}
                required
                placeholder="15"
                defaultValue={edit?.stock ?? 10}
                className={inp}
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Fabric Swatch Color
              </label>
              <input
                name="color"
                type="color"
                defaultValue={edit?.color || '#222222'}
                className="h-11 w-full cursor-pointer border border-stone-300 bg-transparent p-1 dark:border-stone-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {uploading ? 'Uploading to Cloudinary...' : 'Upload Image File'}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploading}
                onChange={async (e) => {
                  for (const f of Array.from(e.target.files ?? []).slice(0, 6)) {
                    await uploadImage(f);
                  }
                }}
                className={`${inp} py-2`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  name="isFeatured"
                  defaultChecked={Boolean(edit?.isFeatured)}
                  className="h-4 w-4 accent-amber-500"
                />
                <span>★ Featured / Hero</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  name="isActive"
                  defaultChecked={edit ? edit.isActive !== false : true}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span>Live on Storefront</span>
              </label>
            </div>

            {/* সরাসরি Image URL পেস্ট ও ১-ক্লিক Preset */}
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Paste Cloudinary / Unsplash Image URL (Max 6)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addImageUrl();
                    }
                  }}
                  placeholder="https://images.unsplash.com/... অথবা https://res.cloudinary.com/..."
                  className={inp}
                />
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => addImageUrl()} className={btnOutline}>
                    + Add URL
                  </button>
                  <button type="button" onClick={applyCategoryPreset} className={btnGold}>
                    ✦ 1-Click Editorial Photo
                  </button>
                </div>
              </div>
            </div>

            {galleryImgs.length > 0 && (
              <div className="sm:col-span-2 lg:col-span-3">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {galleryImgs.map((url) => {
                    const isCover = coverImg === url;
                    return (
                      <div
                        key={url}
                        className={`relative aspect-[3/4] overflow-hidden border-2 ${
                          isCover ? 'border-amber-500' : 'border-stone-700'
                        }`}
                      >
                        <img src={url} alt="Preview" className="h-full w-full object-cover" />
                        {isCover && (
                          <span className="absolute left-1.5 top-1.5 bg-amber-500 px-1.5 py-0.5 text-[9px] font-black uppercase text-stone-950">
                            COVER
                          </span>
                        )}
                        <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/85 p-1.5 text-[10px] font-bold">
                          {!isCover && (
                            <button
                              type="button"
                              onClick={() => setCoverImg(url)}
                              className="text-amber-400"
                            >
                              Set Cover
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeGalleryImage(url)}
                            className="ml-auto text-red-400"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Editorial Description (বাংলা)
              </label>
              <textarea
                name="info"
                rows={2}
                maxLength={500}
                defaultValue={edit?.info}
                className={`${inp} h-auto py-2`}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Editorial Description (English)
              </label>
              <textarea
                name="infoEn"
                rows={2}
                maxLength={500}
                defaultValue={edit?.infoEn}
                className={`${inp} h-auto py-2`}
              />
            </div>

            <div className="sm:col-span-1 lg:col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Size Matrix (Format: SIZE:STOCK — Auto updates total stock)
              </label>
              <input
                name="sizes"
                placeholder="S:4, M:6, L:5, XL:2"
                defaultValue={edit?.sizes?.map((x) => `${x.s}:${x.stock}`).join(', ')}
                onChange={(e) => syncStockFromSizes(e.target.value)}
                className={inp}
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Search & Style Tags
              </label>
              <input
                name="tags"
                placeholder="jamdani, eid, silk"
                defaultValue={edit?.tags?.join(', ')}
                className={inp}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 sm:col-span-2 sm:flex sm:justify-end lg:col-span-3">
              <button type="button" onClick={closeProductForm} className={btnOutline}>
                ← Back / Cancel
              </button>
              <button type="submit" disabled={savingProd || uploading} className={btnPrimary}>
                {savingProd ? 'Saving...' : edit ? 'Save Changes' : 'Publish Piece'}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid grid-cols-1 gap-3 border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900 sm:grid-cols-3">
        <input
          value={prodSearch}
          onChange={(e) => setProdSearch(e.target.value)}
          placeholder="পণ্যের নাম বা ট্যাগ খুঁজুন..."
          className={inp}
        />
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={inp}>
          <option value="all">সব ক্যাটাগরি ({products.length})</option>
          {VALID_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.toUpperCase()}
            </option>
          ))}
        </select>
        <select
          value={stockFilter}
          onChange={(e) =>
            setStockFilter(e.target.value as 'all' | 'low' | 'out' | 'featured' | 'hidden')
          }
          className={inp}
        >
          <option value="all">সব ইনভেন্টরি স্ট্যাটাস</option>
          <option value="featured">★ Featured পণ্যসমূহ</option>
          <option value="low">⚠ লো-স্টক (১–৩ পিস)</option>
          <option value="out">✕ স্টক শেষ (০ পিস)</option>
          <option value="hidden">👁 হিডেন / ড্রাফট পণ্য</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredProducts.map((p) => {
          const thumb = p.img || p.images?.[0];
          const isSelected = selectedIds.includes(p._id);
          const isHidden = p.isActive === false;

          return (
            <div
              key={p._id}
              className={`group flex flex-col justify-between border bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:bg-stone-900 ${
                isSelected
                  ? 'border-amber-500 ring-1 ring-amber-500'
                  : isHidden
                    ? 'border-stone-300 opacity-70 dark:border-stone-800'
                    : 'border-stone-200 hover:border-amber-500/60 dark:border-stone-800'
              }`}
            >
              <div>
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-200 dark:bg-stone-950">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={p.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => openEditProduct(p)}
                      className="flex h-full w-full flex-col items-center justify-center gap-1 border border-dashed border-amber-500/50 text-[10px] font-bold uppercase tracking-widest text-amber-500 hover:bg-amber-500/10"
                    >
                      <span>+ ADD LOOKBOOK PHOTO</span>
                      <span className="text-[9px] text-stone-400">Paste URL or 1-Click Set</span>
                    </button>
                  )}

                  {/* সিলেকশন চেকবক্স ও ক্যাটাগরি */}
                  <div className="absolute left-2 top-2 flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(p._id)}
                      aria-label={`Select ${p.name}`}
                      className="h-4 w-4 cursor-pointer accent-amber-500"
                    />
                    <span className="bg-stone-950/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      {p.category}
                    </span>
                  </div>

                  {/* স্টক ও ফিচার্ড ব্যাজ */}
                  <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold ${
                        p.stock <= 0
                          ? 'bg-red-600 text-white'
                          : p.stock <= 3
                            ? 'bg-amber-500 text-stone-950'
                            : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {p.stock <= 0 ? 'OUT OF STOCK' : `STOCK: ${p.stock}`}
                    </span>
                    {isHidden && (
                      <span className="bg-stone-800 px-2 py-0.5 text-[9px] font-bold uppercase text-stone-300">
                        HIDDEN
                      </span>
                    )}
                  </div>

                  {/* কুইক ফিচার্ড ও ভিজিবিলিটি টগল বাটন */}
                  <div className="absolute bottom-2 right-2 flex gap-1">
                    <button
                      type="button"
                      title={p.isFeatured ? 'Remove from Featured' : 'Mark as Featured'}
                      onClick={() =>
                        quickPatchProduct(
                          p,
                          { isFeatured: !p.isFeatured },
                          !p.isFeatured ? 'Featured করা হয়েছে ★' : 'Featured সরানো হয়েছে',
                          `${p.name} featured → ${!p.isFeatured}`
                        )
                      }
                      className={`px-2 py-0.5 text-[10px] font-bold transition ${
                        p.isFeatured
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-stone-950/80 text-stone-300 hover:text-amber-400'
                      }`}
                    >
                      {p.isFeatured ? '★ Featured' : '☆ Feature'}
                    </button>
                    <button
                      type="button"
                      title={isHidden ? 'Show on Storefront' : 'Hide from Storefront'}
                      onClick={() =>
                        quickPatchProduct(
                          p,
                          { isActive: isHidden },
                          isHidden ? 'স্টোরে লাইভ করা হয়েছে ✓' : 'স্টোর থেকে লুকানো হয়েছে',
                          `${p.name} active → ${isHidden}`
                        )
                      }
                      className="bg-stone-950/80 px-2 py-0.5 text-[10px] font-bold text-stone-200 hover:text-white"
                    >
                      {isHidden ? 'Show' : 'Hide'}
                    </button>
                  </div>
                </div>

                <div className="p-4">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-stone-400"
                      style={{ backgroundColor: p.color || '#222222' }}
                    />
                    <h3 className="line-clamp-1 text-sm font-bold">{p.nameBn || p.name}</h3>
                  </div>
                  <p className="line-clamp-1 text-[11px] text-stone-400">{p.name}</p>

                  {p.sizes && p.sizes.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {p.sizes.map((sz) => (
                        <span
                          key={sz.s}
                          className="border border-stone-200 px-1.5 py-0.5 font-mono text-[9px] text-stone-500 dark:border-stone-800"
                        >
                          {sz.s}:{sz.stock}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-2.5 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-extrabold text-amber-600 dark:text-amber-400">
                        {money(p.price)}
                      </p>
                      {p.oldPrice && p.oldPrice > p.price && (
                        <p className="text-[10px] text-stone-400 line-through">
                          {money(p.oldPrice)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center border border-stone-300 dark:border-stone-700">
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(0, (p.stock || 0) - 1);
                          quickPatchProduct(
                            p,
                            { stock: next },
                            `স্টক আপডেট: ${p.nameBn || p.name} (${next} পিস)`,
                            `${p.name} stock → ${next}`
                          );
                        }}
                        className="flex h-8 w-8 items-center justify-center text-sm font-bold hover:bg-stone-200 dark:hover:bg-stone-800"
                      >
                        −
                      </button>
                      <span className="px-2.5 font-mono text-xs font-bold">{p.stock}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = (p.stock || 0) + 1;
                          quickPatchProduct(
                            p,
                            { stock: next },
                            `স্টক আপডেট: ${p.nameBn || p.name} (${next} পিস)`,
                            `${p.name} stock → ${next}`
                          );
                        }}
                        className="flex h-8 w-8 items-center justify-center text-sm font-bold hover:bg-stone-200 dark:hover:bg-stone-800"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => openEditProduct(p)}
                  className="min-h-[40px] py-2 text-[10px] font-bold uppercase tracking-wider text-stone-700 transition hover:bg-amber-500 hover:text-stone-950 dark:text-stone-200"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => duplicateProduct(p)}
                  className="min-h-[40px] border-l border-stone-200 py-2 text-[10px] font-bold uppercase tracking-wider text-sky-500 transition hover:bg-sky-500 hover:text-white dark:border-stone-800"
                >
                  Clone
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm(`"${p.nameBn || p.name}" মুছে ফেলতে চান?`)) return;
                    try {
                      await api(`/products/${p._id}`, { method: 'DELETE' });
                      logAction('PRODUCT DELETED', `Removed "${p.name}"`, 'warn');
                      notify('পণ্য মুছে ফেলা হয়েছে');
                      await reloadData(true);
                    } catch (x) {
                      notify((x as Error).message, 'error');
                    }
                  }}
                  className="min-h-[40px] border-l border-stone-200 py-2 text-[10px] font-bold uppercase tracking-wider text-red-500 transition hover:bg-red-600 hover:text-white dark:border-stone-800"
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}