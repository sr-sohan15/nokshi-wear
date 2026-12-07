'use client';

import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { Order, Product, money } from '@/lib/types';
import {
  ActivityEntry,
  ORDER_STATUSES,
  OrderMetaMap,
  STATUS_BADGE,
  btnGold,
  btnOutline,
  inp,
} from './types';

interface OrdersTabProps {
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  products?: Product[];
  orderMeta: OrderMetaMap;
  onUpdateOrderMeta?: (orderId: string, patch: { courier?: string; trackingId?: string; note?: string }) => void;
  orderSearch: string;
  setOrderSearch: (v: string) => void;
  onSelectOrder: (o: Order) => void;
  updateOrderStatus: (orderId: string, status: string) => Promise<void>;
  logAction: (action: string, detail: string, level?: ActivityEntry['level']) => void;
  notify: (text: string, type?: 'info' | 'error') => void;
}

type OrderItemLike = {
  product?: unknown;
  id?: string;
  name: string;
  nameBn?: string;
  size?: string;
  qty: number;
  price?: number;
  img?: string;
  category?: string;
};

type SortOrderOption = 'newest' | 'oldest' | 'amount_desc' | 'risk_desc';

const STORE_ORIGIN = process.env.NEXT_PUBLIC_STORE_URL || 'http://localhost:3000';

const PHOTO_BY_NAME: Record<string, string> = {
  'Kashmiri Embroidered Winter Shawl':
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85',
  'কাশ্মীরি এমব্রয়ডারি উইন্টার শাল':
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85',
  'Velvet Border Pashmina Shawl':
    'https://images.unsplash.com/photo-1583391733956-6c78276477e2?auto=format&fit=crop&w=900&q=85',
  'Handloom Khadi Winter Kurti':
    'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=85',
  'Wool Blend Mock-Neck Top':
    'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=900&q=85',
  'Artisanal Cardigan Sweater':
    'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85',
  'Nokshi Kantha Winter Stole':
    'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=85',
  'Cozy Fleece Pullover Tunic':
    'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=85',
  'Maroon Jacquard Winter Shawl':
    'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85',
  'Ribbed Turtleneck Knitwear':
    'https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?auto=format&fit=crop&w=900&q=85',
  'Gold Zari Winter Wrap':
    'https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3?auto=format&fit=crop&w=900&q=85',
  'Handloom Cotton Winter Co-ord':
    'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=85',
  'Plush Sherpa Winter Jacket':
    'https://images.unsplash.com/photo-1548624313-0396c75e4b1a?auto=format&fit=crop&w=900&q=85',
  'Embroidered Wool Poncho':
    'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=900&q=85',
  'Brushed Flannel Winter Shirt':
    'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=85',
  'Heritage Cable Knit Sweater':
    'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=85',
  'Silk-Wool Blend Winter Shawl':
    'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85',
  'Quilted Winter Vest Women':
    'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=900&q=85',
  'Heavy Khadi Winter Panjabi':
    'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=85',
  'Charcoal Wool Blend Panjabi':
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85',
  'Plaid Flannel Overshirt':
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85',
  'Olive Quilted Bomber Jacket':
    'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=900&q=85',
  'Crewneck Merino Blend Sweater':
    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85',
  'Heavy Fleece Hoodie Men':
    'https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=900&q=85',
  'Embroidered Winter Kabli Set':
    'https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=900&q=85',
  'Puffer Hooded Winter Jacket':
    'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=85',
  'Corduroy Winter Overshirt':
    'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85',
  "Men's Heritage Wool Shawl":
    'https://images.unsplash.com/photo-1520975954732-35dd22299614?auto=format&fit=crop&w=900&q=85',
  'Quarter-Zip Thermal Sweatshirt':
    'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?auto=format&fit=crop&w=900&q=85',
  'Brushed Twill Winter Chinos':
    'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85',
  'Camel Wool Blend Overcoat':
    'https://images.unsplash.com/photo-1539533113208-f6df8cc8b543?auto=format&fit=crop&w=900&q=85',
  'Fleece Lined Denim Jacket':
    'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=900&q=85',
  'Artisanal Khadi Waistcoat':
    'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=85',
  'Waffle Knit Thermal Tee':
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85',
  'Winter Fleece Jogger Pants':
    'https://images.unsplash.com/photo-1552902865-b72c031ac5ea?auto=format&fit=crop&w=900&q=85',
  'V-Neck Knit Pullover Men':
    'https://images.unsplash.com/photo-1614975059251-992f11792b9f?auto=format&fit=crop&w=900&q=85',
  'Kids Cozy Knit Sweater':
    'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=85',
  'Kids Hooded Fleece Jacket':
    'https://images.unsplash.com/photo-1503919545889-aef636e10ad4?auto=format&fit=crop&w=900&q=85',
  'Kids Button Cardigan Set':
    'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=900&q=85',
  'Kids Winter Puffer Coat':
    'https://images.unsplash.com/photo-1514090458221-65bb69cf63e6?auto=format&fit=crop&w=900&q=85',
  'Kids Fleece Sweatshirt Set':
    'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=900&q=85',
  'Kids Wool Muffler & Beanie Set':
    'https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=900&q=85',
  'Kids Festive Winter Panjabi':
    'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=900&q=85',
  'Kids Sherpa Zip Hoodie':
    'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=900&q=85',
  'Kids Cable Knit Pullover':
    'https://images.unsplash.com/photo-1471286174890-9c112ffca5b4?auto=format&fit=crop&w=900&q=85',
  'Kids Thermal Lounge Set':
    'https://images.unsplash.com/photo-1519457431-44ccd64a579b?auto=format&fit=crop&w=900&q=85',
  'কিতবস থার্মাল লাউঞ্জ সেট':
    'https://images.unsplash.com/photo-1519457431-44ccd64a579b?auto=format&fit=crop&w=900&q=85',
};

function normalizePhotoUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes('res.cloudinary.com/demo/')) return undefined;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('/')) return `${STORE_ORIGIN}${trimmed}`;
  return undefined;
}

function resolveFallbackByLabel(label: string): string {
  const text = label.toLowerCase();
  for (const [key, photo] of Object.entries(PHOTO_BY_NAME)) {
    if (text.includes(key.toLowerCase())) return photo;
  }
  if (text.includes('কিতবস') || text.includes('kids') || text.includes('লাউঞ্জ')) {
    return 'https://images.unsplash.com/photo-1519457431-44ccd64a579b?auto=format&fit=crop&w=900&q=85';
  }
  if (text.includes('শাল') || text.includes('shawl')) {
    return 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85';
  }
  if (text.includes('পাঞ্জাবি') || text.includes('panjabi') || text.includes('men')) {
    return 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=85';
  }
  return 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85';
}

function buildOrderWhatsAppUrl(o: Order, trackingId?: string, courier?: string): string {
  const digits = (o.phone || '').replace(/\D/g, '');
  const intl = digits.startsWith('880')
    ? digits
    : digits.startsWith('0')
      ? `88${digits}`
      : `880${digits}`;

  const itemLines = (o.items || [])
    .map((i) => `• ${i.name}${i.size ? ` (${i.size})` : ''} × ${i.qty}`)
    .join('\n');

  const trackLine = trackingId
    ? `\n🚚 কুরিয়ার: ${courier || 'Courier'} | Tracking: ${trackingId}`
    : '';

  const text = encodeURIComponent(
    `আসসালামু আলাইকুম ${o.name},\nNOKSHI WEAR থেকে আপনার অর্ডার #${o._id
      .slice(-8)
      .toUpperCase()} সম্পর্কে জানাচ্ছি:\n\n${itemLines}\n\nমোট বিল: ৳${Number(
      o.total || 0
    ).toLocaleString('en-BD')} (${(o.pay || 'COD').toUpperCase()})\nস্ট্যাটাস: ${(
      o.status || 'pending'
    ).toUpperCase()}${trackLine}\n\nধন্যবাদ!`
  );

  return `https://wa.me/${intl}?text=${text}`;
}

export default function OrdersTab({
  orders,
  setOrders,
  products = [],
  orderMeta,
  onUpdateOrderMeta,
  orderSearch,
  setOrderSearch,
  onSelectOrder,
  updateOrderStatus,
  logAction,
  notify,
}: OrdersTabProps) {
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderPayFilter, setOrderPayFilter] = useState<string>('all');
  const [orderRiskFilter, setOrderRiskFilter] = useState<'all' | 'flagged'>('all');
  const [sortBy, setSortBy] = useState<SortOrderOption>('newest');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const summary = useMemo(() => {
    let pendingCount = 0;
    let readyToShipCount = 0;
    let highRiskCount = 0;
    let activeCodTotal = 0;

    for (const o of orders) {
      if (o.status === 'pending') pendingCount += 1;
      if (o.status === 'confirmed') readyToShipCount += 1;
      if ((o.risk?.score ?? 0) >= 25) highRiskCount += 1;
      if (
        (o.pay || 'cod').toLowerCase() === 'cod' &&
        o.status !== 'cancelled' &&
        o.status !== 'delivered'
      ) {
        activeCodTotal += Number(o.total || 0);
      }
    }

    return { pendingCount, readyToShipCount, highRiskCount, activeCodTotal };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const list = orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (orderPayFilter !== 'all' && (o.pay || '').toLowerCase() !== orderPayFilter) return false;
      if (orderRiskFilter === 'flagged' && (o.risk?.score ?? 0) < 25) return false;

      const q = orderSearch.trim().toLowerCase();
      if (!q) return true;
      const meta = orderMeta[o._id];
      const itemText = (o.items || [])
        .map((i) => `${i.name} ${i.size || ''}`)
        .join(' ');
      return `${o.name} ${o.phone} ${o.address} ${o._id} ${o.trx ?? ''} ${
        meta?.trackingId ?? ''
      } ${itemText}`
        .toLowerCase()
        .includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'amount_desc') return Number(b.total || 0) - Number(a.total || 0);
      if (sortBy === 'risk_desc') return (b.risk?.score ?? 0) - (a.risk?.score ?? 0);
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });
  }, [orders, orderStatusFilter, orderPayFilter, orderRiskFilter, orderSearch, orderMeta, sortBy]);

  async function handleBulkOrderStatus(status: string) {
    if (!selectedOrderIds.length) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedOrderIds.map((id) => api(`/orders/${id}`, { method: 'PATCH', body: { status } }))
      );
      setOrders((prev) =>
        prev.map((o) => (selectedOrderIds.includes(o._id) ? { ...o, status } : o))
      );
      logAction(
        'BULK DISPATCH',
        `Updated ${selectedOrderIds.length} orders → ${status.toUpperCase()}`,
        'warn'
      );
      notify(`${selectedOrderIds.length}টি অর্ডার ${status.toUpperCase()} করা হয়েছে ✓`);
      setSelectedOrderIds([]);
    } catch (x) {
      notify((x as Error).message, 'error');
    } finally {
      setBulkBusy(false);
    }
  }

  function getItemThumb(item: OrderItemLike): string {
    const direct = normalizePhotoUrl(item.img);
    if (direct) return direct;

    const matched = products.find(
      (p) =>
        String(p._id) === String(item.product) ||
        String(p._id) === String(item.id) ||
        p.nameBn === item.name ||
        p.name === item.name
    );

    if (matched) {
      const candidates = [matched.img, ...(matched.images ?? [])];
      for (const u of candidates) {
        const valid = normalizePhotoUrl(u);
        if (valid) return valid;
      }
      if (matched.name && PHOTO_BY_NAME[matched.name]) {
        return PHOTO_BY_NAME[matched.name];
      }
    }

    const label = `${item.nameBn || ''} ${item.name || ''}`;
    return resolveFallbackByLabel(label);
  }

  function exportOrdersCourierPDF() {
    const target = selectedOrderIds.length
      ? orders.filter((o) => selectedOrderIds.includes(o._id))
      : filteredOrders;

    if (!target.length) {
      notify('এক্সপোর্ট করার মতো কোনো অর্ডার নেই', 'error');
      return;
    }

    const win = window.open('', '_blank', 'width=1120,height=780');
    if (!win) {
      notify('পপ-আপ ব্লক করা আছে—অনুগ্রহ করে পপ-আপ অনুমতি দিন', 'error');
      return;
    }

    const escapeHtml = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const rowsHtml = target
      .map((o, idx) => {
        const m = orderMeta[o._id];
        const items = (o.items ?? []) as OrderItemLike[];

        const itemsHtml = items
          .map((i) => {
            const thumb = escapeHtml(getItemThumb(i));
            const title = escapeHtml(i.nameBn || i.name);
            const sizeBadge = i.size
              ? `<strong>[${escapeHtml(i.size)}]</strong>`
              : `<em>[Free]</em>`;
            const qty = escapeHtml(i.qty);

            return `
              <div class="item-row">
                <img src="${thumb}" alt="${title}" class="item-img" />
                <div class="item-info">
                  <div class="item-title">${title}</div>
                  <div class="item-meta">${sizeBadge} × <strong>${qty}</strong></div>
                </div>
              </div>
            `;
          })
          .join('');

        const payInfo =
          o.pay && o.pay.toLowerCase() !== 'cod'
            ? `${escapeHtml(o.pay.toUpperCase())}${
                o.trx ? `<br/><small class="trx">Trx: ${escapeHtml(o.trx)}</small>` : ''
              }`
            : 'COD';

        const courierInfo =
          m?.courier || m?.trackingId
            ? `${escapeHtml(m?.courier || 'Courier')}${
                m?.trackingId ? `<br/><small>CN: ${escapeHtml(m.trackingId)}</small>` : ''
              }`
            : '—';

        return `
          <tr>
            <td class="center">${idx + 1}</td>
            <td class="mono">#${escapeHtml(o._id.slice(-8).toUpperCase())}</td>
            <td><strong>${escapeHtml(o.name)}</strong></td>
            <td class="mono">${escapeHtml(o.phone)}</td>
            <td>${escapeHtml(o.address)}</td>
            <td>${itemsHtml || '—'}</td>
            <td class="right"><strong>৳${Number(o.total || 0).toLocaleString('en-BD')}</strong></td>
            <td>${payInfo}</td>
            <td>${courierInfo}</td>
            <td class="center"><span class="badge">${escapeHtml(
              (o.status || 'pending').toUpperCase()
            )}</span></td>
          </tr>
        `;
      })
      .join('');

    const totalAmount = target.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const todayStr = new Date().toLocaleDateString('en-GB');

    win.document.write(`
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="utf-8" />
        <title>Nokshi Courier Dispatch - ${escapeHtml(todayStr)}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 10mm;
          }
          * { box-sizing: border-box; }
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            margin: 0;
            padding: 8px;
            color: #1c1917;
            background: #ffffff;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2px solid #d97706;
            padding-bottom: 10px;
            margin-bottom: 14px;
          }
          .brand { font-size: 20px; font-weight: 900; letter-spacing: 1.5px; }
          .sub { font-size: 12px; color: #57534e; margin-top: 3px; }
          .meta { text-align: right; font-size: 12px; color: #44403c; line-height: 1.5; }
          table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            font-size: 12px;
          }
          th, td {
            border: 1px solid #d6d3d1;
            padding: 7px 8px;
            vertical-align: middle;
            text-align: left;
            word-wrap: break-word;
            overflow-wrap: break-word;
          }
          th {
            background: #fef3c7;
            color: #292524;
            font-weight: 700;
            font-size: 11.5px;
          }
          tr:nth-child(even) td { background: #fafaf9; }
          .item-row {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 6px;
          }
          .item-row:last-child { margin-bottom: 0; }
          .item-img {
            width: 46px;
            height: 58px;
            object-fit: cover;
            object-position: top;
            border: 1px solid #cbd5e1;
            border-radius: 3px;
            flex-shrink: 0;
          }
          .item-info { flex: 1; min-width: 0; line-height: 1.35; }
          .item-title { font-weight: 700; color: #1c1917; }
          .item-meta { font-size: 11px; color: #44403c; margin-top: 3px; }
          .trx { font-family: Consolas, monospace; font-size: 10.5px; color: #44403c; }
          .center { text-align: center; }
          .right { text-align: right; }
          .mono { font-family: Consolas, monospace; font-size: 11px; }
          .badge {
            display: inline-block;
            padding: 2px 6px;
            border: 1px solid #a8a29e;
            font-size: 10px;
            font-weight: 700;
            border-radius: 3px;
            white-space: nowrap;
          }
          .summary {
            margin-top: 14px;
            display: flex;
            justify-content: flex-end;
            font-size: 14px;
            font-weight: 800;
          }
          @media print {
            body { padding: 0; }
            .item-img, th, .badge {
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">NOKSHI ATELIER — COURIER DISPATCH</div>
            <div class="sub">কুরিয়ার হ্যান্ডওভার ও প্যাকিং তালিকা</div>
          </div>
          <div class="meta">
            <div><strong>Date:</strong> ${escapeHtml(todayStr)}</div>
            <div><strong>Total Orders:</strong> ${target.length}</div>
          </div>
        </div>

        <table>
          <colgroup>
            <col style="width: 34px;" />
            <col style="width: 82px;" />
            <col style="width: 125px;" />
            <col style="width: 102px;" />
            <col style="width: 125px;" />
            <col style="width: 215px;" />
            <col style="width: 82px;" />
            <col style="width: 105px;" />
            <col style="width: 78px;" />
            <col style="width: 86px;" />
          </colgroup>
          <thead>
            <tr>
              <th class="center">#</th>
              <th>Invoice</th>
              <th>Customer</th>
              <th>Phone</th>
              <th>Address</th>
              <th>Item, Photo, Size & Qty</th>
              <th class="right">Amount</th>
              <th>Payment</th>
              <th>Courier</th>
              <th class="center">Status</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="summary">
          Total Payable: &nbsp;৳${totalAmount.toLocaleString('en-BD')}
        </div>

        <script>
          (function () {
            function triggerPrint() {
              setTimeout(function () {
                window.print();
              }, 300);
            }
            var imgs = Array.prototype.slice.call(document.images || []);
            if (!imgs.length) {
              triggerPrint();
              return;
            }
            var remaining = imgs.length;
            var done = false;
            function finishOne() {
              if (done) return;
              remaining -= 1;
              if (remaining <= 0) {
                done = true;
                triggerPrint();
              }
            }
            imgs.forEach(function (img) {
              if (img.complete) {
                finishOne();
              } else {
                img.addEventListener('load', finishOne, { once: true });
                img.addEventListener('error', finishOne, { once: true });
              }
            });
            setTimeout(function () {
              if (!done) {
                done = true;
                triggerPrint();
              }
            }, 2500);
          })();
        </script>
      </body>
      </html>
    `);
    win.document.close();
    logAction(
      'COURIER PDF EXPORT',
      `Opened PDF dispatch sheet with thumbnails for ${target.length} orders`
    );
    notify(`${target.length}টি অর্ডারের ছবি-সহ কুরিয়ার PDF প্রস্তুত হয়েছে ✓`);
  }

  return (
    <div className="grid gap-4 sm:gap-5">
      {/* কুইক ডিসপ্যাচ ও KPI ফিল্টার বার */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setOrderStatusFilter(orderStatusFilter === 'pending' ? 'all' : 'pending')}
          className={`border p-3.5 text-left transition ${
            orderStatusFilter === 'pending'
              ? 'border-amber-500 bg-amber-500/10'
              : 'border-stone-200 bg-white hover:border-amber-500/50 dark:border-stone-800 dark:bg-stone-900'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber-500">
            ⏳ Pending Verification
          </p>
          <p className="mt-1 text-xl font-black">{summary.pendingCount}</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setOrderStatusFilter(orderStatusFilter === 'confirmed' ? 'all' : 'confirmed')
          }
          className={`border p-3.5 text-left transition ${
            orderStatusFilter === 'confirmed'
              ? 'border-sky-500 bg-sky-500/10'
              : 'border-stone-200 bg-white hover:border-sky-500/50 dark:border-stone-800 dark:bg-stone-900'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-sky-500">
            📦 Ready To Dispatch
          </p>
          <p className="mt-1 text-xl font-black">{summary.readyToShipCount}</p>
        </button>

        <div className="border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-500">
            💵 Active COD Pipeline
          </p>
          <p className="mt-1 text-xl font-black text-emerald-600 dark:text-emerald-400">
            {money(summary.activeCodTotal)}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setOrderRiskFilter(orderRiskFilter === 'flagged' ? 'all' : 'flagged')
          }
          className={`border p-3.5 text-left transition ${
            orderRiskFilter === 'flagged'
              ? 'border-red-500 bg-red-500/10'
              : 'border-stone-200 bg-white hover:border-red-500/50 dark:border-stone-800 dark:bg-stone-900'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-red-500">
            ⚠ Risk Flagged
          </p>
          <p className="mt-1 text-xl font-black">{summary.highRiskCount}</p>
        </button>
      </div>

      {/* টপ অ্যাকশন ও বাল্ক বার */}
      <div className="flex flex-col justify-between gap-3 border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={
                filteredOrders.length > 0 &&
                filteredOrders.every((o) => selectedOrderIds.includes(o._id))
              }
              onChange={(e) =>
                setSelectedOrderIds(e.target.checked ? filteredOrders.map((o) => o._id) : [])
              }
              className="h-4 w-4 accent-amber-500"
            />
            <span>সব সিলেক্ট ({filteredOrders.length})</span>
          </label>

          {selectedOrderIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 sm:border-l sm:border-stone-300 sm:pl-3 dark:sm:border-stone-700">
              <span className="font-mono text-[11px] font-bold text-amber-500">
                {selectedOrderIds.length} SELECTED:
              </span>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkOrderStatus('confirmed')}
                className="min-h-[34px] border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-sky-500 hover:bg-sky-500 hover:text-white"
              >
                ✓ Confirm
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkOrderStatus('shipped')}
                className="min-h-[34px] border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-indigo-400 hover:bg-indigo-500 hover:text-white"
              >
                🚚 Ship
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkOrderStatus('delivered')}
                className="min-h-[34px] border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-500 hover:bg-emerald-500 hover:text-white"
              >
                ★ Deliver
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkOrderStatus('cancelled')}
                className="min-h-[34px] border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-red-500 hover:bg-red-600 hover:text-white"
              >
                ✕ Cancel
              </button>
            </div>
          )}
        </div>

        <button type="button" onClick={exportOrdersCourierPDF} className={btnGold}>
          📄 Courier PDF ({selectedOrderIds.length || filteredOrders.length})
        </button>
      </div>

      {/* সার্চ, ফিল্টার ও সর্টিং */}
      <div className="grid grid-cols-1 gap-3 border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900 sm:grid-cols-2 lg:grid-cols-5">
        <input
          value={orderSearch}
          onChange={(e) => setOrderSearch(e.target.value)}
          placeholder="নাম, ফোন, TrxID, CN বা প্রোডাক্ট..."
          className={inp}
        />
        <select
          value={orderStatusFilter}
          onChange={(e) => setOrderStatusFilter(e.target.value)}
          className={inp}
        >
          <option value="all">সব স্ট্যাটাস ({orders.length})</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.toUpperCase()} ({orders.filter((o) => o.status === s).length})
            </option>
          ))}
        </select>
        <select
          value={orderPayFilter}
          onChange={(e) => setOrderPayFilter(e.target.value)}
          className={inp}
        >
          <option value="all">সব পেমেন্ট মেথড</option>
          <option value="cod">Cash on Delivery (COD)</option>
          <option value="bkash">bKash</option>
          <option value="nagad">Nagad</option>
        </select>
        <select
          value={orderRiskFilter}
          onChange={(e) => setOrderRiskFilter(e.target.value as 'all' | 'flagged')}
          className={inp}
        >
          <option value="all">সব রিস্ক লেভেল</option>
          <option value="flagged">⚠ শুধু ঝুঁকিপূর্ণ / সতর্ক অর্ডার</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOrderOption)}
          className={inp}
        >
          <option value="newest">সর্বশেষ অর্ডার (Newest)</option>
          <option value="oldest">পুরাতন অর্ডার (Oldest)</option>
          <option value="amount_desc">সর্বোচ্চ বিল (Highest ৳)</option>
          <option value="risk_desc">সর্বোচ্চ রিস্ক স্কোর</option>
        </select>
      </div>

      {/* অর্ডার কার্ড লিস্ট */}
      <div className="grid gap-3.5">
        {filteredOrders.map((o) => {
          const riskScore = o.risk?.score ?? 0;
          const riskReasons = o.risk?.reasons ?? [];
          const checked = selectedOrderIds.includes(o._id);
          const meta = orderMeta[o._id];
          const isDigitalPay = o.pay && o.pay !== 'cod';
          const items = (o.items ?? []) as OrderItemLike[];
          const orderDateStr = o.createdAt
            ? new Date(o.createdAt).toLocaleString('bn-BD', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })
            : '';

          return (
            <div
              key={o._id}
              className={`grid gap-3.5 border bg-white p-4 text-xs transition-all duration-200 sm:p-5 dark:bg-stone-900 ${
                checked
                  ? 'border-amber-500 shadow-lg'
                  : riskScore >= 50
                    ? 'border-red-500/60'
                    : 'border-stone-200 hover:border-amber-500/50 dark:border-stone-800'
              }`}
            >
              {/* অর্ডার হেডার: কাস্টমার তথ্য + দ্রুত স্ট্যাটাস বাটন */}
              <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelectedOrderIds((prev) =>
                        e.target.checked ? [...prev, o._id] : prev.filter((id) => id !== o._id)
                      )
                    }
                    className="mt-1 h-4 w-4 shrink-0 accent-amber-500"
                  />
                  <div className="grid gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-stone-400">
                        #{o._id.slice(-8).toUpperCase()}
                      </span>
                      <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                        {o.name}
                      </span>
                      <a
                        href={`tel:${o.phone}`}
                        className="font-mono text-amber-600 hover:underline dark:text-amber-400"
                      >
                        · 📞 {o.phone}
                      </a>
                      <a
                        href={buildOrderWhatsAppUrl(o, meta?.trackingId, meta?.courier)}
                        target="_blank"
                        rel="noreferrer"
                        className="border border-emerald-600/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 transition hover:bg-emerald-600 hover:text-white dark:text-emerald-400"
                      >
                        WhatsApp
                      </a>
                      {orderDateStr && (
                        <span className="text-[10px] text-stone-400">· {orderDateStr}</span>
                      )}
                      {riskScore >= 50 ? (
                        <span className="bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                          ⚠ High Risk ({riskScore})
                        </span>
                      ) : riskScore >= 25 ? (
                        <span className="bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase text-stone-950">
                          সতর্ক ({riskScore})
                        </span>
                      ) : null}
                    </div>
                    <p className="text-stone-500 dark:text-stone-400">📍 {o.address}</p>

                    {riskReasons.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {riskReasons.map((reason, i) => (
                          <span
                            key={i}
                            className="border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-500"
                          >
                            ⚠ {reason}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* ইনলাইন কুরিয়ার ও ট্র্যাকিং এডিটর */}
                    {onUpdateOrderMeta ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <select
                          value={meta?.courier || ''}
                          onChange={(e) =>
                            onUpdateOrderMeta(o._id, { courier: e.target.value })
                          }
                          className="h-7 border border-stone-300 bg-transparent px-2 text-[11px] dark:border-stone-700"
                        >
                          <option value="">Courier সিলেক্ট...</option>
                          <option value="Steadfast">Steadfast</option>
                          <option value="Pathao">Pathao</option>
                          <option value="RedX">RedX</option>
                          <option value="Sundarban">Sundarban</option>
                        </select>
                        <input
                          value={meta?.trackingId || ''}
                          onChange={(e) =>
                            onUpdateOrderMeta(o._id, { trackingId: e.target.value })
                          }
                          placeholder="CN / Tracking ID..."
                          className="h-7 w-40 border border-stone-300 bg-transparent px-2 font-mono text-[11px] dark:border-stone-700"
                        />
                      </div>
                    ) : (
                      (meta?.courier || meta?.trackingId || meta?.note) && (
                        <p className="text-[11px] text-sky-600 dark:text-sky-400">
                          🚚 {meta.courier || 'Courier'}
                          {meta.trackingId ? ` · Tracking: ${meta.trackingId}` : ''}
                          {meta.note ? ` · Note: ${meta.note}` : ''}
                        </p>
                      )
                    )}
                  </div>
                </div>

                {/* এক ক্লিকে স্ট্যাটাস বদলানোর সহজ কন্ট্রোল */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {o.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(o._id, 'confirmed')}
                      className="min-h-[34px] border border-sky-500/50 bg-sky-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-sky-600 transition hover:bg-sky-500 hover:text-white dark:text-sky-400"
                    >
                      ✓ Confirm
                    </button>
                  )}
                  {(o.status === 'pending' || o.status === 'confirmed') && (
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(o._id, 'shipped')}
                      className="min-h-[34px] border border-indigo-500/50 bg-indigo-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-indigo-600 transition hover:bg-indigo-500 hover:text-white dark:text-indigo-400"
                    >
                      🚚 Ship
                    </button>
                  )}
                  {o.status !== 'delivered' && o.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(o._id, 'delivered')}
                      className="min-h-[34px] border border-emerald-500/50 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-600 transition hover:bg-emerald-500 hover:text-white dark:text-emerald-400"
                    >
                      ★ Deliver
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectOrder(o)}
                    className={btnOutline}
                  >
                    🧾 Invoice
                  </button>
                  <select
                    value={o.status}
                    onChange={(e) => updateOrderStatus(o._id, e.target.value)}
                    className={`${inp} w-32 font-bold uppercase`}
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* অর্ডার করা প্রোডাক্টসমূহ */}
              {items.length > 0 && (
                <div className="grid grid-cols-1 gap-3 border-t border-stone-100 pt-3 md:grid-cols-2 dark:border-stone-800">
                  {items.map((item, idx) => {
                    const thumb = getItemThumb(item);
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-4 border border-stone-200 bg-stone-50 p-2.5 text-xs dark:border-stone-800 dark:bg-stone-950"
                      >
                        <img
                          src={thumb}
                          alt={item.name}
                          onError={(e) => {
                            e.currentTarget.src =
                              'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85';
                          }}
                          className="h-28 w-24 shrink-0 border border-stone-200 object-cover object-top shadow-xs dark:border-stone-800"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p className="line-clamp-2 text-sm font-bold text-stone-900 dark:text-stone-100">
                            {item.nameBn || item.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                            {item.size ? (
                              <span className="border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-700 dark:text-amber-300">
                                Size: {item.size}
                              </span>
                            ) : (
                              <span className="border border-stone-300 px-2 py-0.5 text-stone-500 dark:border-stone-700">
                                Free Size
                              </span>
                            )}
                            <span className="border border-stone-300 bg-white px-2 py-0.5 font-bold text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
                              Qty: {item.qty}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-stone-500">
                            {money(item.price || 0)} × {item.qty} ={' '}
                            <strong className="text-stone-900 dark:text-stone-100">
                              {money((item.price || 0) * (item.qty || 1))}
                            </strong>
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ফুটার: মোট বিল, ডেলিভারি/ডিসকাউন্ট, পেমেন্ট, TrxID ও স্ট্যাটাস */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 text-[11px] dark:border-stone-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                    মোট বিল: {money(o.total)}
                  </span>
                  {typeof o.delivery === 'number' && (
                    <span className="text-[10px] text-stone-400">
                      (ডেলিভারি: {o.delivery === 0 ? 'FREE' : money(o.delivery)}
                      {o.discount ? ` · ছাড়: -${money(o.discount)}` : ''})
                    </span>
                  )}
                  <span className="border border-stone-300 bg-stone-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200">
                    {o.pay?.toUpperCase() || 'COD'}
                  </span>

                  {isDigitalPay && (
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`border px-2 py-0.5 font-mono text-[11px] font-bold uppercase ${
                          o.pay === 'bkash'
                            ? 'border-pink-500/40 bg-pink-500/10 text-pink-500'
                            : 'border-orange-500/40 bg-orange-500/10 text-orange-500'
                        }`}
                      >
                        TrxID: {o.trx || 'MISSING'}
                      </span>
                      {o.trx && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(o.trx!);
                            notify(`TrxID "${o.trx}" কপি হয়েছে ✓`);
                          }}
                          className="border border-stone-300 px-2 py-0.5 text-[10px] font-bold uppercase text-stone-600 transition hover:border-amber-500 hover:text-amber-500 dark:border-stone-700 dark:text-stone-300"
                        >
                          Copy
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <span
                  className={`border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    STATUS_BADGE[o.status] ?? ''
                  }`}
                >
                  {o.status}
                </span>
              </div>
            </div>
          );
        })}

        {filteredOrders.length === 0 && (
          <div className="border border-stone-200 bg-white p-10 text-center text-xs text-stone-400 dark:border-stone-800 dark:bg-stone-900">
            কোনো অর্ডার পাওয়া যায়নি।
          </div>
        )}
      </div>
    </div>
  );
}