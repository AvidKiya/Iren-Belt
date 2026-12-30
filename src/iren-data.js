import { irenAsset } from './iren-woo-api.js';

export const irenCategories = [
  { id: 1, slug: 'leather', name: 'چرم', count: 3 },
  { id: 2, slug: 'suede', name: 'جیر', count: 2 },
  { id: 3, slug: 'woven', name: 'بافته و گره‌ای', count: 1 },
  { id: 4, slug: 'elastic', name: 'کشی و روزمره', count: 1 },
  { id: 5, slug: 'accessories', name: 'اکسسوری و ست', count: 1 },
];

export const irenColorPalette = {
  'قهوه‌ای': '#7a4b32', 'مشکی': '#17181a', 'زرشکی': '#7d2935', 'قهوه‌ای تیره': '#3b2920',
  'طبیعی': '#c7ad8c', 'کرم': '#e5d7bd', 'طلایی': '#c49a45',
};

const images = (number) => [
  irenAsset(`/images/belt-${((number - 1) % 5) + 1}.jpg`),
  irenAsset(`/images/product-${((number - 1) % 10) + 1}.jpg`),
];

export const irenProducts = [
  {
    id: 101, slug: 'classic-brown', code: 'IB-101', name: 'کمربند چرم کلاسیک', category: 'leather', categories: ['چرم', 'کلاسیک'],
    price: 890000, wholesalePrice: 720000, inStock: true, badge: 'پرفروش', featured: true,
    image: images(1)[0], gallery: images(1), colors: ['قهوه‌ای', 'مشکی'],
    description: 'کمربند چرم کلاسیک با سگک فلزی و دوخت مقاوم؛ انتخابی برای استایل روزمره و رسمی.',
    variations: [
      { id: 1101, color: 'قهوه‌ای', price: 890000, wholesalePrice: 720000, inStock: true, image: images(1)[0] },
      { id: 1102, color: 'مشکی', price: 890000, wholesalePrice: 720000, inStock: true, image: images(1)[1] },
    ],
  },
  {
    id: 102, slug: 'suede-ruby', code: 'IB-102', name: 'کمربند جیر یاقوتی', category: 'suede', categories: ['جیر', 'ویژه'],
    price: 1250000, wholesalePrice: 990000, inStock: true, badge: 'جدید', featured: true,
    image: images(2)[0], gallery: images(2), colors: ['زرشکی', 'قهوه‌ای تیره'],
    description: 'جیر نرم با رنگ یاقوتی و یراق فلزی؛ مناسب تکمیل استایل خاص.',
    variations: [
      { id: 1201, color: 'زرشکی', price: 1250000, wholesalePrice: 990000, inStock: true, image: images(2)[0] },
      { id: 1202, color: 'قهوه‌ای تیره', price: 1250000, wholesalePrice: 990000, inStock: false, image: images(2)[1] },
    ],
  },
  {
    id: 103, slug: 'woven-knot', code: 'IB-103', name: 'کمربند بافته گره‌ای', category: 'woven', categories: ['بافته', 'گره‌ای'],
    price: 650000, wholesalePrice: 490000, inStock: true, badge: '', featured: true,
    image: images(3)[0], gallery: images(3), colors: ['طبیعی', 'مشکی'], description: 'بافت دستی با گره مقاوم و ظاهر طبیعی.', variations: [],
  },
  {
    id: 104, slug: 'elastic-basic', code: 'IB-104', name: 'کمربند کشی روزمره', category: 'elastic', categories: ['کشی', 'روزمره'],
    price: 390000, wholesalePrice: 290000, inStock: true, badge: '', featured: false,
    image: images(4)[0], gallery: images(4), colors: ['مشکی', 'قهوه‌ای'], description: 'کمربند کشی سبک و منعطف برای استفاده روزانه.', variations: [],
  },
  {
    id: 105, slug: 'metal-gold', code: 'IB-105', name: 'کمربند سگک طلایی', category: 'leather', categories: ['چرم', 'سگک‌دار'],
    price: 1490000, wholesalePrice: 1190000, inStock: true, badge: 'لوکس', featured: true,
    image: images(5)[0], gallery: images(5), colors: ['قهوه‌ای', 'مشکی'], description: 'چرم باکیفیت با سگک طلایی برای استایل‌های ویژه.', variations: [],
  },
  {
    id: 106, slug: 'fabric-stripe', code: 'IB-106', name: 'کمربند پارچه‌ای راه‌راه', category: 'woven', categories: ['پارچه‌ای', 'راه‌راه'],
    price: 450000, wholesalePrice: 340000, inStock: true, badge: '', featured: false,
    image: images(6)[0], gallery: images(6), colors: ['مشکی', 'کرم'], description: 'پارچه مقاوم با طرح راه‌راه و وزن سبک.', variations: [],
  },
  {
    id: 107, slug: 'slim-black', code: 'IB-107', name: 'کمربند باریک مشکی', category: 'leather', categories: ['چرم', 'باریک'],
    price: 520000, wholesalePrice: 400000, inStock: false, badge: '', featured: false,
    image: images(7)[0], gallery: images(7), colors: ['مشکی'], description: 'مدل باریک و مینیمال با چرم مشکی.', variations: [],
  },
  {
    id: 108, slug: 'gift-set', code: 'IB-108', name: 'ست هدیه ایرن', category: 'accessories', categories: ['ست', 'هدیه'],
    price: 1900000, wholesalePrice: 1500000, inStock: true, badge: 'هدیه', featured: true,
    image: images(8)[0], gallery: images(8), colors: ['قهوه‌ای', 'مشکی'], description: 'ست کمربند و اکسسوری در بسته‌بندی اختصاصی ایرن.', variations: [],
  },
];

export const irenSettings = {
  siteName: 'Iren Belt', tagline: 'کمربند ایرن', announcement: 'ارسال سفارش‌ها از تهران و شهرستان',
  phone: '', whatsapp: '', email: '', address: '', instagram: '', telegram: '',
  supportPhone: '', supportWhatsApp: '', rubika: '', logoImage: '/images/iren-belt-logo-emblem.png', heroImage: '/images/iren-hero-banner-logo.png',
  heroTitle: 'کمربند ایرن', heroText: 'کیفیت چرم، طراحی اختصاصی و خرید آسان؛ برای استفاده شخصی و همکاری تجاری.',
  footerText: 'کمربند ایرن؛ همراه استایل و کسب‌وکار شما.', shippingNote: 'زمان و روش ارسال را هنگام ثبت سفارش با پشتیبانی هماهنگ کنید.',
  seoDescription: 'فروشگاه مستقل کمربند ایرن؛ خرید تکی و همکاری عمده با قیمت اختصاصی.',
  wholesaleEnabled: true, colleagueRegistration: true,
  wholesalePricingMode: 'manual', wholesaleDiscountPercent: 20, wholesaleMinimumInvoice: 3000000,
  wholesaleNotice: 'حداقل فاکتور عمده ۳ میلیون تومان است؛ رنگ و تعداد آزاد است، به‌جز پک ثابت محصولات مردانه.',
};

export const irenDemoColleagues = [
  { id: 9001, name: 'درخواست نمایشی', username: 'partner_demo', email: 'partner@example.com', phone: '', business: 'کارگاه نمونه', message: 'این ردیف فقط برای نمایش پنل است.', status: 'pending', requestedAt: '1405/10/09', demo: true },
];

export const irenDemoAdmins = [
  { id: 1, name: 'مدیر ایرن', username: 'admin', role: 'iren_admin', demo: true },
];

export const irenDemoPaymentSettings = {
  enabled: true,
  method: 'card_to_card',
  bankName: 'بانک نمونه ایرن',
  cardHolder: 'نام صاحب حساب ایرن',
  cardNumber: '0000000000000000',
  sheba: '',
  description: 'مبلغ دقیق سفارش را واریز کنید و تصویر واضح رسید را ارسال نمایید.',
  expiresMinutes: 15,
  requireApproval: true,
  demo: true,
};

export const irenDemoSupportTickets = [
  {
    id: 'T-1001', owner: 'customer', customer: 'کاربر ایرن', phone: '', subject: 'راهنمایی سفارش',
    status: 'open', createdAt: '1405/10/09 10:30', updatedAt: '1405/10/09 10:32', demo: true,
    messages: [
      { id: 'msg-1001', sender: 'support', text: 'سلام کاربر ایرن؛ خوش آمدید. برای راهنمایی سفارش یا همکاری چگونه می‌توانیم کمکتان کنیم؟', attachments: [], createdAt: '1405/10/09 10:32' },
    ],
  },
];
