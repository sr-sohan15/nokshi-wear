import mongoose, { Schema, model, models, Types } from 'mongoose';

/* ==================== 1. USER MODEL ==================== */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, maxlength: 300, default: '' },
    zone: { type: String, enum: ['dhaka', 'outside'], default: 'dhaka' },
    wishlist: [{ type: Types.ObjectId, ref: 'Product' }],
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    resetHash: { type: String, select: false },
    resetExp: Date,
    pwdAt: Date,
  },
  { timestamps: true }
);

export const User = models.User || model('User', userSchema);

/* ==================== 2. PRODUCT MODEL ==================== */
const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    nameBn: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 1 },
    oldPrice: { type: Number, min: 0 },
    category: {
      type: String,
      enum: ['men', 'women', 'kids', 'accessories'],
      required: true,
      index: true,
    },
    stock: { type: Number, default: 0, min: 0 },
    sizes: [
      {
        _id: false,
        s: { type: String, trim: true },
        stock: { type: Number, default: 0, min: 0 },
      },
    ],
    info: { type: String, default: '' },
    infoEn: { type: String, default: '' },
    tags: [{ type: String, trim: true }],
    img: { type: String, default: '' },
    images: [{ type: String }],
    color: { type: String, default: '#222222' },
    isFeatured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    soldCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

productSchema.index({ category: 1, isActive: 1, createdAt: -1 });
productSchema.index({ name: 'text', nameBn: 'text', tags: 'text' });

export const Product = models.Product || model('Product', productSchema);

/* ==================== 3. ORDER MODEL ==================== */
const orderSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', index: true },
    items: [
      {
        _id: false,
        product: { type: Types.ObjectId, ref: 'Product' },
        name: String,
        nameBn: String,
        qty: { type: Number, min: 1 },
        price: Number,
        size: String,
        img: String,
      },
    ],
    subtotal: Number,
    total: { type: Number, required: true },
    delivery: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    coupon: { type: String, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, lowercase: true, trim: true },
    address: { type: String, required: true, trim: true },
    zone: { type: String, enum: ['dhaka', 'outside'], default: 'dhaka' },
    note: { type: String, trim: true, maxlength: 200 },
    risk: {
      score: { type: Number, default: 0 },
      reasons: [String],
    },
    pay: { type: String, enum: ['cod', 'bkash', 'nagad'], default: 'cod' },
    trx: { type: String, uppercase: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
      default: 'pending',
      index: true,
    },
    statusHistory: [
      {
        _id: false,
        status: String,
        at: { type: Date, default: Date.now },
        note: String,
      },
    ],
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

export const Order = models.Order || model('Order', orderSchema);

/* ==================== 4. REVIEW MODEL ==================== */
const reviewSchema = new Schema(
  {
    product: { type: Types.ObjectId, ref: 'Product', required: true },
    user: { type: Types.ObjectId, ref: 'User', required: true },
    uname: { type: String, trim: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    body: { type: String, maxlength: 300, trim: true },
    ok: { type: Boolean, default: false },
  },
  { timestamps: true }
);

reviewSchema.index({ product: 1, user: 1 }, { unique: true }); // এক ইউজার এক পণ্যে একবার
reviewSchema.index({ product: 1, ok: 1, createdAt: -1 });

export const Review = models.Review || model('Review', reviewSchema);

/* ==================== 5. CART MODEL ==================== */
const cartSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [
      {
        _id: false,
        product: { type: Types.ObjectId, ref: 'Product' },
        qty: { type: Number, min: 1 },
        size: String,
      },
    ],
    remindedAt: Date,
  },
  { timestamps: true }
);

export const Cart = models.Cart || model('Cart', cartSchema);

/* ==================== 6. COUPON MODEL ==================== */
const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['percent', 'flat'], required: true },
    value: { type: Number, required: true, min: 1 },
    minOrder: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, default: 0, min: 0 },
    maxUses: { type: Number, default: 0, min: 0 },
    uses: { type: Number, default: 0, min: 0 },
    expires: Date,
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Coupon = models.Coupon || model('Coupon', couponSchema);

/* ==================== 7. DYNAMIC STORE SETTINGS MODEL ==================== */
const settingsSchema = new Schema(
  {
    key: { type: String, default: 'default', unique: true },
    brandName: { type: String, default: 'NOKSHI WEAR', trim: true },
    siteUrl: { type: String, default: 'https://axymart.com', trim: true },
    appIconUrl: { type: String, default: '/icon-512.png' },
    loginBgUrl: {
      type: String,
      default:
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1800&q=85',
    },

    // ডেলিভারি চার্জ ও ফ্রি শিপিং
    insideDhakaFee: { type: Number, default: 80, min: 0 },
    outsideDhakaFee: { type: Number, default: 130, min: 0 },
    freeDeliveryAbove: { type: Number, default: 3000, min: 0 },
    exchangeDays: { type: Number, default: 7, min: 1 },

    // পেমেন্ট মার্চেন্ট নম্বর
    bkashNumber: { type: String, default: '01724247815', trim: true },
    nagadNumber: { type: String, default: '01724247815', trim: true },

    // কাস্টমার সাপোর্ট ও ঠিকানা
    supportPhone: { type: String, default: '01724247815', trim: true },
    whatsappNumber: { type: String, default: '01724247815', trim: true },
    supportEmail: { type: String, default: 'sr.sohan7815@gmail.com', trim: true },
    addressBn: {
      type: String,
      default: 'মিরপুর ৬, ব্লক ডি, রোড ২৩, হাউজ ১৫/১৬, ঢাকা',
      trim: true,
    },
    addressEn: {
      type: String,
      default: 'Mirpur 6, Block D, Road 23, House 15/16, Dhaka',
      trim: true,
    },
    careOpenHour: { type: Number, default: 10, min: 0, max: 23 },
    careCloseHour: { type: Number, default: 22, min: 0, max: 23 },

    // এনাউন্সমেন্ট ব্যানার ও পলিসি টেক্সট
    bannerText: {
      type: String,
      default: 'ATELIER LAUNCH EDITION · COMPLIMENTARY SHIPPING ON ORDERS ABOVE ৳3,000',
    },
    bannerTextBn: {
      type: String,
      default: 'নকশি এটেলিয়ার কালেকশন · ৳৩,০০০+ অর্ডারে ফ্রি হোম ডেলিভারি',
    },
    bannerActive: { type: Boolean, default: true },
    returnPolicyBn: { type: String, default: '' },
    returnPolicyEn: { type: String, default: '' },
    privacyPolicyBn: { type: String, default: '' },
    privacyPolicyEn: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Settings = models.Settings || model('Settings', settingsSchema);

export default mongoose;