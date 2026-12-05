'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Award,
  MapPin,
  Users2,
  HeartHandshake,
  ChevronDown,
  SlidersHorizontal,
  Check,
  ChevronLeft,
  CircleUserRound,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
  AlertCircle,
  Package,
  RefreshCw,
  LogOut,
  Menu,
  Mail,
  ShieldCheck,
  Truck,
  Zap,
  Building2,
  CheckCircle2,
  Quote,
  Loader2,
  Gift,
  Copy,
  Tag,
  Percent,
  Share2,
  CheckCheck,
  Ticket,
  Clock,
  Timer,
  Eye,
  EyeOff,
  KeyRound,
  ArrowLeft,
  CreditCard,
  Lock,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { saveAuth, getAuthUser, clearAuth, isAuthenticated } from '@/lib/auth';
import { Product, Category, Order, CartLine, User, PlatformStats, Coupon, ReferralData, SiteSettings, StorefrontInitData, UserDashboardData, RecentDispatch, PaginationMeta } from '@/lib/types';
import { DEFAULT_SITE_SETTINGS } from '@/lib/settings';
import { money, sleep } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { PaginationControls } from '@/components/ui/pagination';
import { StorefrontHeader } from '@/components/StorefrontHeader';
import { StorefrontFooter } from '@/components/StorefrontFooter';

type View = 'home' | 'shop' | 'product' | 'checkout' | 'confirmation' | 'account' | 'about' | 'privacy' | 'delivery';

function formatCouponExpiry(expiresAt?: string, isUsed?: number | boolean, isExpired?: boolean) {
  if (Number(isUsed) === 1 || isUsed === true) {
    return { text: 'Redeemed', expired: false, urgent: false };
  }
  if (!expiresAt) {
    return { text: '7 Days', expired: false, urgent: false };
  }
  const expiryTime = new Date(expiresAt.replace(' ', 'T')).getTime();
  const now = Date.now();
  const diffMs = expiryTime - now;

  if (diffMs <= 0 || isExpired) {
    return { text: 'Expired', expired: true, urgent: false };
  }

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) {
    return { text: `${days}d ${hours}h left`, expired: false, urgent: days <= 1 };
  }
  if (hours > 0) {
    return { text: `${hours}h ${mins}m left`, expired: false, urgent: true };
  }
  return { text: `${mins}m left`, expired: false, urgent: true };
}

export default function Page() {
  const [view, setView] = useState<View>('home');
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [shopProducts, setShopProducts] = useState<Product[]>([]);
  const [shopPage, setShopPage] = useState(1);
  const [shopPagination, setShopPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    total_pages: 1,
    has_next: false,
    has_prev: false,
  });
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [shopInitialized, setShopInitialized] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [recentDispatches, setRecentDispatches] = useState<RecentDispatch[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');
  const [showScrollDown, setShowScrollDown] = useState(true);

  // Async Isolated States
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  // Auth & Account State
  const [user, setUser] = useState<Partial<User> | null>(null);
  const [accountMode, setAccountMode] = useState<'login' | 'register' | 'verify_notice'>('login');
  const [authForm, setAuthForm] = useState({ first_name: '', last_name: '', email: '', password: '', referral_code: '' });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');


  // Referral & Coupon State
  const [referralData, setReferralData] = useState<ReferralData | null>(null);
  const [referralLoading, setReferralLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');

  // User Orders
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersPagination, setOrdersPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 7,
    total: 0,
    total_pages: 1,
    has_next: false,
    has_prev: false,
  });
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Checkout State
  const [checkoutForm, setCheckoutForm] = useState({ shipping_address: '', payment_method: 'Bank Transfer' });
  const [cardForm, setCardForm] = useState({ card_number: '', expiry: '', cvv: '', cardholder_name: '' });
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [lastOrderResult, setLastOrderResult] = useState<{ order_id: string | number; total_amount: number | string } | null>(null);

  // Dynamic Virtual Account State for Bank Transfer
  const [virtualAccount, setVirtualAccount] = useState<{
    bank_name: string;
    account_number: string;
    account_name: string;
    amount: number;
    reference: string;
    expires_in_minutes: number;
    expires_at: string;
  } | null>(null);
  const [virtualAccountLoading, setVirtualAccountLoading] = useState(false);
  const [virtualAccountError, setVirtualAccountError] = useState('');
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [verifyPaymentLoadingId, setVerifyPaymentLoadingId] = useState<number | string | null>(null);
  const [transferSuccessData, setTransferSuccessData] = useState<{
    order_id: string | number;
    total_amount: number | string;
    reference?: string;
    bank_name?: string;
    account_number?: string;
    receiptPayload?: {
      items: { name: string; quantity: number; price: number | string }[];
      subtotal: number;
      discount: number;
      tax: number;
      total: number | string;
      shippingAddress: string;
      paymentMethod: string;
    };
  } | null>(null);

  // Newsletter State
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterMsg, setNewsletterMsg] = useState('');

  // History-aware Navigation Function
  function navigateTo(newView: View, extraParams?: Record<string, string | number>, replace = false) {
    setView(newView);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', newView);
      if (extraParams) {
        Object.entries(extraParams).forEach(([k, v]) => {
          url.searchParams.set(k, String(v));
        });
      }
      if (newView !== 'product') {
        url.searchParams.delete('id');
      }
      if (replace) {
        window.history.replaceState({ view: newView, ...extraParams }, '', url.toString());
      } else {
        window.history.pushState({ view: newView, ...extraParams }, '', url.toString());
      }
    }
  }

  // Listen for browser Back/Forward navigation (popstate)
  useEffect(() => {
    function handlePopState(e: PopStateEvent) {
      const params = new URLSearchParams(window.location.search);
      const rawView = params.get('view') || e.state?.view || 'home';
      if (rawView === 'privacy' || rawView === 'privacy-policy') {
        if (siteSettings.privacy_policy_url && siteSettings.privacy_policy_url.startsWith('http')) {
          window.location.href = siteSettings.privacy_policy_url;
          return;
        }
        setView('privacy');
        return;
      }
      if (rawView === 'delivery' || rawView === 'returns' || rawView === 'delivery-returns') {
        if (siteSettings.delivery_returns_url && siteSettings.delivery_returns_url.startsWith('http')) {
          window.location.href = siteSettings.delivery_returns_url;
          return;
        }
        setView('delivery');
        return;
      }
      const urlView = rawView as View;
      const validViews: View[] = ['home', 'shop', 'product', 'checkout', 'confirmation', 'account', 'about', 'privacy', 'delivery'];
      if (validViews.includes(urlView)) {
        setView(urlView);
      } else {
        setView('home');
      }

      const prodId = params.get('id');
      if (prodId) {
        const found =
          shopProducts.find((p) => String(p.product_id) === String(prodId)) ||
          products.find((p) => String(p.product_id) === String(prodId));
        if (found) {
          setSelectedProduct(found);
        } else {
          apiRequest<Product>(`/api/products/products.php/${prodId}`)
            .then((prod) => {
              if (prod && prod.product_id) setSelectedProduct(prod);
            })
            .catch(() => {});
        }
      }
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [products, shopProducts]);

  useEffect(() => {
    loadInitialData();

    // Initialize local cart from localStorage
    let savedLocalCart: CartLine[] = [];
    if (typeof window !== 'undefined') {
      try {
        const storedCart = localStorage.getItem('shopit_cart');
        if (storedCart) {
          const parsed = JSON.parse(storedCart);
          if (Array.isArray(parsed) && parsed.length > 0) {
            savedLocalCart = parsed;
            setCart(parsed);
          }
        }
      } catch {
        // ignore storage error
      }
      setCartLoaded(true);

      // Check initial view & category filter from URL
      const params = new URLSearchParams(window.location.search);
      const urlCat = params.get('category') || params.get('category_id');
      if (urlCat && !Number.isNaN(Number(urlCat))) {
        setSelectedCategory(parseInt(urlCat, 10));
      }
      const urlView = params.get('view') as View;
      if (urlView && ['home', 'shop', 'product', 'checkout', 'confirmation', 'account', 'about'].includes(urlView)) {
        setView(urlView);
        if (urlView === 'product') {
          const initialProdId = params.get('id');
          if (initialProdId) {
            apiRequest<Product>(`/api/products/products.php/${initialProdId}`)
              .then((prod) => {
                if (prod && prod.product_id) setSelectedProduct(prod);
              })
              .catch(() => {});
          }
        }
      }

      // Check for referral code in query params: ?ref=CODE
      const ref = params.get('ref');
      if (ref) {
        const cleanRef = ref.trim().toUpperCase();
        try {
          localStorage.setItem('shopit_ref_code', cleanRef);
        } catch {
          // localStorage disabled fallback
        }
        setAuthForm((prev) => ({ ...prev, referral_code: cleanRef }));
        setAccountMode('register');
        setView('account');
        notify(`Referral code ${cleanRef} applied! Create an account to receive 20% OFF.`);
      } else {
        try {
          const storedRef = localStorage.getItem('shopit_ref_code');
          if (storedRef) {
            setAuthForm((prev) => ({ ...prev, referral_code: storedRef }));
          }
        } catch {
          // ignore
        }
      }

      // Check for email verification link ?verify_token=...
      const verifyToken = params.get('verify_token') || params.get('token');
      if (verifyToken) {
        apiRequest('/api/users/verify-email.php', 'POST', { token: verifyToken })
          .then((res: any) => {
            if (res.token) {
              saveAuth(res.token, {
                user_id: res.user_id,
                first_name: res.first_name,
                last_name: res.last_name,
                email: res.email,
                role: res.role,
                is_verified: true,
              });
              setUser({
                user_id: res.user_id,
                first_name: res.first_name,
                last_name: res.last_name,
                email: res.email,
                role: res.role,
                is_verified: true,
              });
              notify('🎉 Email verified successfully! Welcome to your ShopIt Account Dashboard.');
              setView('account');
              loadUserDashboard(savedLocalCart);
            }
          })
          .catch((err: any) => {
            notify(err.message || 'Verification link is invalid, expired, or already activated.');
          })
          .finally(() => {
            // Remove token from browser address bar while maintaining clean URL
            const newUrl = window.location.pathname + '?view=account';
            window.history.replaceState({ view: 'account' }, '', newUrl);
          });
      }
    }

    if (isAuthenticated()) {
      setUser(getAuthUser());
      loadUserDashboard();
    }
  }, []);

  // Listen for single-device session replacement or token expiry
  useEffect(() => {
    function handleUnauthorized(evt: Event) {
      const detail = (evt as CustomEvent<{ message?: string; code?: string }>)?.detail;
      clearAuth();
      setUser(null);
      setUserOrders([]);
      setReferralData(null);
      setAppliedCoupon(null);
      setCart([]);
      try {
        localStorage.removeItem('shopit_cart');
      } catch {
        // ignore
      }
      setAccountMode('login');
      const notice =
        detail?.code === 'SESSION_REPLACED'
          ? 'You were signed out because your account was logged in on another device.'
          : detail?.message || 'Your session expired. Please sign in again.';
      setSessionNotice(notice);
      notify(notice);
      navigateTo('account');
    }

    window.addEventListener('shopit_user_unauthorized', handleUnauthorized);
    return () => window.removeEventListener('shopit_user_unauthorized', handleUnauthorized);
  }, []);

  // Reload user profile, orders, and rewards on entering account view
  useEffect(() => {
    if (view === 'account' && isAuthenticated()) {
      loadUserDashboard();
    }
  }, [view]);

  // Sync Cart to LocalStorage and Backend Database (Debounced)
  useEffect(() => {
    if (!cartLoaded) return;

    try {
      if (cart.length > 0) {
        localStorage.setItem('shopit_cart', JSON.stringify(cart));
      } else {
        localStorage.removeItem('shopit_cart');
      }
    } catch {
      // ignore
    }

    if (isAuthenticated()) {
      const timer = setTimeout(() => {
        const itemsToSend = cart.map((line) => ({
          product_id: line.product_id,
          quantity: line.quantity,
        }));
        apiRequest('/api/cart/cart.php', 'POST', { items: itemsToSend, mode: 'replace' }, true).catch(() => {});
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [cart, cartLoaded]);


  useEffect(() => {
    function updateScrollControl() {
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
      setShowScrollDown(!atBottom);
    }

    updateScrollControl();
    window.addEventListener('scroll', updateScrollControl, { passive: true });
    window.addEventListener('resize', updateScrollControl);
    return () => {
      window.removeEventListener('scroll', updateScrollControl);
      window.removeEventListener('resize', updateScrollControl);
    };
  }, []);

  // Fetch all initial storefront data in a single network round-trip
  async function loadInitialData() {
    setProductsLoading(true);
    setCategoriesLoading(true);
    setProductsError('');

    try {
      const initData = await apiRequest<StorefrontInitData>('/api/storefront/init.php?page=1&limit=12');
      if (initData) {
        if (initData.settings) {
          setSiteSettings(initData.settings);
          if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const reqView = params.get('view');
            if (reqView === 'privacy' || reqView === 'privacy-policy') {
              if (initData.settings.privacy_policy_url && initData.settings.privacy_policy_url.startsWith('http')) {
                window.location.href = initData.settings.privacy_policy_url;
                return;
              }
              setView('privacy');
            }
            if (reqView === 'delivery' || reqView === 'returns' || reqView === 'delivery-returns') {
              if (initData.settings.delivery_returns_url && initData.settings.delivery_returns_url.startsWith('http')) {
                window.location.href = initData.settings.delivery_returns_url;
                return;
              }
              setView('delivery');
            }
          }
        }
        if (Array.isArray(initData.products)) {
          setProducts(initData.products);
          setShopProducts(initData.products);
          setShopInitialized(true);
        }
        if (initData.products_pagination) {
          setShopPagination(initData.products_pagination);
        }
        if (Array.isArray(initData.categories)) {
          setCategories(initData.categories);
        }
        if (initData.stats) {
          setStats(initData.stats);
        }
        if (Array.isArray(initData.recent_dispatches)) {
          setRecentDispatches(initData.recent_dispatches);
        }
      }
    } catch {
      // Fallback if unified endpoint is unavailable
      Promise.allSettled([
        apiRequest<{ products?: Product[]; pagination?: PaginationMeta } | Product[]>('/api/products/products.php?page=1&limit=12')
          .then((d) => {
            const list = Array.isArray(d) ? d : (d?.products ?? []);
            setProducts(list);
            setShopProducts(list);
            setShopInitialized(true);
            if (!Array.isArray(d) && d?.pagination) setShopPagination(d.pagination);
          })
          .catch((err: any) => setProductsError(err.message || 'Unable to connect to product catalog.')),
        apiRequest<Category[]>('/api/categories/categories.php')
          .then((d) => { if (Array.isArray(d)) setCategories(d); })
          .catch(() => {}),
        apiRequest<PlatformStats>('/api/stats/overview.php')
          .then((d) => { if (d) setStats(d); })
          .catch(() => {}),
      ]);
    } finally {
      setProductsLoading(false);
      setCategoriesLoading(false);
    }
  }

  // Debounce storefront search and reset to page 1
  useEffect(() => {
    const t = setTimeout(() => {
      setShopPage(1);
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  async function loadShopProducts(targetPage = shopPage, targetSearch = debouncedSearch, targetCategory = selectedCategory) {
    setProductsLoading(true);
    setProductsError('');
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        limit: '12',
      });
      if (targetSearch) qs.set('search', targetSearch);
      if (targetCategory !== null) qs.set('category_id', String(targetCategory));

      const data = await apiRequest<{ products?: Product[]; pagination?: PaginationMeta } | Product[]>(
        `/api/products/products.php?${qs.toString()}`
      );
      const list = Array.isArray(data) ? data : (data?.products ?? []);
      setShopProducts(Array.isArray(list) ? list : []);
      if (!Array.isArray(data) && data?.pagination) {
        setShopPagination(data.pagination);
      }
    } catch (err: any) {
      setProductsError(err.message || 'Unable to connect to product catalog.');
    } finally {
      setProductsLoading(false);
    }
  }

  // Fetch paginated shop products when browsing Shop view with page/search/category changes
  useEffect(() => {
    if (!shopInitialized || view !== 'shop') return;
    loadShopProducts(shopPage, debouncedSearch, selectedCategory);
  }, [view, shopPage, debouncedSearch, selectedCategory, shopInitialized]);

  // Fetch unified customer account data in a single network round-trip
  async function loadUserDashboard(guestCartToMerge?: CartLine[], targetOrdersPage = ordersPage) {
    if (!isAuthenticated()) return;
    setOrdersLoading(true);
    setReferralLoading(true);
    try {
      const data = await apiRequest<UserDashboardData>(
        `/api/users/dashboard.php?orders_page=${targetOrdersPage}&orders_limit=7`,
        'GET',
        undefined,
        true
      );
      if (data) {
        if (data.profile) setUser(data.profile);
        if (Array.isArray(data.orders)) setUserOrders(data.orders);
        if (data.orders_pagination) {
          setOrdersPagination(data.orders_pagination);
          setOrdersPage(data.orders_pagination.page);
        }
        if (data.referrals) setReferralData(data.referrals);
        if (Array.isArray(data.cart)) {
          setCart(data.cart);
          try {
            if (data.cart.length > 0) {
              localStorage.setItem('shopit_cart', JSON.stringify(data.cart));
            }
          } catch {}
        }
      }
    } catch {
      // Fallback to individual requests if unified endpoint is unavailable
      loadUserProfile();
      loadUserOrders(targetOrdersPage);
      loadReferralData();
      loadUserCart(guestCartToMerge);
    } finally {
      setOrdersLoading(false);
      setReferralLoading(false);
    }
  }

  async function loadUserProfile() {
    try {
      const profile = await apiRequest<User>('/api/users/profile.php', 'GET', undefined, true);
      setUser(profile);
    } catch {
      clearAuth();
      setUser(null);
    }
  }

  async function loadUserOrders(targetPage = ordersPage) {
    setOrdersLoading(true);
    try {
      const data = await apiRequest<{ orders?: Order[]; pagination?: PaginationMeta } | Order[]>(
        `/api/users/orders.php?page=${targetPage}&limit=7`,
        'GET',
        undefined,
        true
      );
      const list = Array.isArray(data) ? data : (data?.orders ?? []);
      setUserOrders(Array.isArray(list) ? list : []);
      if (!Array.isArray(data) && data?.pagination) {
        setOrdersPagination(data.pagination);
        setOrdersPage(data.pagination.page);
      }
    } catch {
      setUserOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }

  async function loadReferralData() {
    if (!isAuthenticated()) return;
    setReferralLoading(true);
    try {
      const data = await apiRequest<ReferralData>('/api/referrals/my-referrals.php', 'GET', undefined, true);
      if (data) {
        setReferralData(data);
      }
    } catch {
      // Ignore fallback
    } finally {
      setReferralLoading(false);
    }
  }

  async function loadUserCart(guestCartToMerge?: CartLine[]) {
    if (!isAuthenticated()) return;
    try {
      if (guestCartToMerge && guestCartToMerge.length > 0) {
        const itemsToSend = guestCartToMerge.map((l) => ({
          product_id: l.product_id,
          quantity: l.quantity,
        }));
        const res = await apiRequest<{ message: string; cart: CartLine[] }>(
          '/api/cart/cart.php',
          'POST',
          { items: itemsToSend, mode: 'merge' },
          true
        );
        if (res && Array.isArray(res.cart)) {
          setCart(res.cart);
          try {
            localStorage.setItem('shopit_cart', JSON.stringify(res.cart));
          } catch {}
        }
      } else {
        const res = await apiRequest<{ cart: CartLine[] }>('/api/cart/cart.php', 'GET', undefined, true);
        if (res && Array.isArray(res.cart)) {
          setCart(res.cart);
          try {
            if (res.cart.length > 0) {
              localStorage.setItem('shopit_cart', JSON.stringify(res.cart));
            }
          } catch {}
        }
      }
    } catch {
      // ignore fallback
    }
  }

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  }

  function openProduct(p: Product) {
    setSelectedProduct(p);
    navigateTo('product', { id: p.product_id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function addToCart(product: Product, quantity = 1) {
    if (product.stock_quantity <= 0) {
      notify('This item is currently out of stock.');
      return;
    }
    setCart((current) => {
      const existing = current.find((l) => l.product_id === product.product_id);
      if (existing) {
        const newQty = Math.min(product.stock_quantity, existing.quantity + quantity);
        return current.map((l) => (l.product_id === product.product_id ? { ...l, quantity: newQty } : l));
      }
      return [...current, { product_id: product.product_id, product, quantity: Math.min(product.stock_quantity, quantity) }];
    });
    notify(product.product_name + ' added to your shopping bag.');
  }

  function updateQuantity(id: number, delta: number) {
    setCart((current) =>
      current
        .map((l) => {
          if (l.product_id === id) {
            const newQty = l.quantity + delta;
            if (newQty <= 0) return null;
            return { ...l, quantity: Math.min(l.product.stock_quantity, newQty) };
          }
          return l;
        })
        .filter(Boolean) as CartLine[]
    );
  }

  // Cart & Discount Calculations
  const totalCartItems = cart.reduce((sum, line) => sum + line.quantity, 0);
  const isCouponEligible = totalCartItems >= 3;
  const subtotal = cart.reduce((sum, line) => sum + Number(line.product.price) * line.quantity, 0);
  const activeDiscountPercent = appliedCoupon && isCouponEligible ? Number(appliedCoupon.discount_percent) : 0;
  const discountAmount = Math.round((subtotal * activeDiscountPercent) / 100);
  const finalSubtotal = Math.max(0, subtotal - discountAmount);
  const tax = finalSubtotal * ((siteSettings.vat_percent ?? 7.5) / 100);
  const grandTotal = finalSubtotal + tax;

  async function handleApplyCoupon(codeToApply?: string) {
    const code = (codeToApply || couponInput).trim();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }

    if (totalCartItems < 3) {
      setCouponError(`Coupons require at least 3 items in your cart (currently: ${totalCartItems}). Please add more items to use coupon.`);
      return;
    }

    setCouponLoading(true);
    setCouponError('');
    try {
      const res = await apiRequest('/api/coupons/validate.php', 'POST', {
        coupon_code: code,
        item_count: totalCartItems,
      }, true);

      if (res.coupon) {
        setAppliedCoupon(res.coupon);
        setCouponInput(res.coupon.code);
        notify(`Coupon ${res.coupon.code} applied! ${res.discount_percent}% discount unlocked.`);
      }
    } catch (err: any) {
      setCouponError(err.message || 'Invalid or expired coupon code.');
    } finally {
      setCouponLoading(false);
    }
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
    notify('Coupon removed from order.');
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      if (accountMode === 'register') {
        const registeredEmail = authForm.email;
        const res = await apiRequest('/api/users/register.php', 'POST', {
          first_name: authForm.first_name,
          last_name: authForm.last_name,
          email: authForm.email,
          password: authForm.password,
          referral_code: authForm.referral_code || undefined,
        });
        notify(res.message || 'Account created! A verification link has been sent to your email.');
        setAuthForm((prev) => ({ ...prev, email: registeredEmail, password: '' }));
        try {
          localStorage.removeItem('shopit_ref_code');
        } catch {
          // ignore
        }
        setAccountMode('verify_notice');

        // Optional frontend Nodemailer trigger
        if (res.debug_token) {
          fetch('/api/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'verification',
              to: registeredEmail,
              name: authForm.first_name,
              token: res.debug_token,
              frontendUrl: window.location.origin,
            }),
          }).catch(() => {});
        }
      } else {
        const guestItems = cart;
        const res = await apiRequest('/api/users/login.php', 'POST', {
          email: authForm.email,
          password: authForm.password,
        });
        saveAuth(res.token, {
          user_id: res.user_id,
          first_name: res.first_name,
          last_name: res.last_name,
          email: res.email,
        });
        setUser({
          user_id: res.user_id,
          first_name: res.first_name,
          last_name: res.last_name,
          email: res.email,
        });
        setAuthForm({ first_name: '', last_name: '', email: '', password: '', referral_code: '' });
        setSessionNotice('');
        notify('Logged in successfully.');
        loadUserDashboard(guestItems);

        // Optional frontend Nodemailer login alert trigger
        fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'login_alert',
            to: res.email,
            name: res.first_name,
            time: new Date().toLocaleString(),
          }),
        }).catch(() => {});
      }
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    apiRequest('/api/users/logout.php', 'POST', undefined, true).catch(() => {});
    clearAuth();
    setUser(null);
    setUserOrders([]);
    setReferralData(null);
    setAppliedCoupon(null);
    setSessionNotice('');
    setCart([]);
    try {
      localStorage.removeItem('shopit_cart');
    } catch {
      // ignore
    }
    setAuthForm({ first_name: '', last_name: '', email: '', password: '', referral_code: '' });
    navigateTo('home');
    notify('Logged out successfully.');
  }

  async function fetchVirtualAccount(amount: number) {
    if (!isAuthenticated()) return;
    setVirtualAccountLoading(true);
    setVirtualAccountError('');
    try {
      const res = await apiRequest('/api/checkout/virtual-account.php', 'POST', { amount }, true);
      if (res && res.account_number) {
        setVirtualAccount(res);
      } else {
        setVirtualAccountError(res?.error || 'Failed to generate dynamic virtual bank account.');
      }
    } catch (err: any) {
      setVirtualAccountError(err.message || 'Unable to connect to dynamic virtual account engine.');
    } finally {
      setVirtualAccountLoading(false);
    }
  }

  // Automatically generate dynamic virtual account on Bank Transfer selection or total change
  useEffect(() => {
    if (view === 'checkout' && checkoutForm.payment_method === 'Bank Transfer' && isAuthenticated() && grandTotal > 0) {
      fetchVirtualAccount(grandTotal);
    }
  }, [view, checkoutForm.payment_method, grandTotal]);

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setCheckoutError('');

    if (!isAuthenticated()) {
      navigateTo('account');
      setAccountMode('login');
      setAuthForm({ first_name: '', last_name: '', email: '', password: '', referral_code: '' });
      notify('Please sign in or create an account to complete checkout.');
      return;
    }

    if (cart.length === 0) {
      setCheckoutError('Your cart is empty.');
      return;
    }

    // If card payment is selected, validate card fields
    if (checkoutForm.payment_method === 'Debit Card' || checkoutForm.payment_method === 'Credit Card') {
      const cleanCardNum = cardForm.card_number.replace(/\s+/g, '');
      if (cleanCardNum.length < 16) {
        setCheckoutError('Please enter a valid 16-digit debit/credit card number.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardForm.expiry.trim())) {
        setCheckoutError('Please enter a valid card expiry date in MM/YY format.');
        return;
      }
      if (cardForm.cvv.trim().length < 3) {
        setCheckoutError('Please enter a valid 3-digit CVV security code.');
        return;
      }
      if (!cardForm.cardholder_name.trim()) {
        setCheckoutError('Please enter the name on the card.');
        return;
      }
    }

    setCheckoutLoading(true);
    try {
      const currentCartItems = cart.map((line) => ({
        name: line.product.product_name,
        quantity: line.quantity,
        price: line.product.price,
      }));
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

      const isBankTransfer = checkoutForm.payment_method === 'Bank Transfer';
      const payload = {
        shipping_address: checkoutForm.shipping_address,
        payment_method: checkoutForm.payment_method,
        coupon_code: appliedCoupon && isCouponEligible ? appliedCoupon.code : null,
        payment_reference: isBankTransfer ? virtualAccount?.reference || undefined : undefined,
        idempotency_key: idempotencyKey,
        items: cart.map((line) => ({
          product_id: line.product_id,
          quantity: line.quantity,
        })),
      };

      // Option A Step 1: Reserve inventory & create order in 'Awaiting Payment'
      const result = await apiRequest('/api/checkout/checkout.php', 'POST', payload, true);
      const finalOrderId = result.order_id;
      const finalOrderTotal = result.total_amount ?? grandTotal;

      setLastOrderResult({
        order_id: finalOrderId,
        total_amount: finalOrderTotal,
      });

      const receiptSnapshot = {
        items: currentCartItems,
        subtotal,
        discount: discountAmount,
        tax,
        total: finalOrderTotal,
        shippingAddress: checkoutForm.shipping_address,
        paymentMethod: checkoutForm.payment_method,
      };

      const capturedTransferData = isBankTransfer
        ? {
            order_id: finalOrderId,
            total_amount: finalOrderTotal,
            reference: virtualAccount?.reference,
            bank_name: virtualAccount?.bank_name,
            account_number: virtualAccount?.account_number,
            receiptPayload: receiptSnapshot,
          }
        : null;

      let approvedStatus: Order['order_status'] = (result.order_status as Order['order_status']) || 'Awaiting Payment';
      let paymentStatus = result.payment_status || 'Pending';

      // For instant methods (Card, PayPal, Crypto, Corporate Invoice), verify & debit in Step 2 before approving order
      if (!isBankTransfer) {
        const verifyRes = await apiRequest('/api/checkout/verify-payment.php', 'POST', {
          order_id: finalOrderId,
        }, true);
        approvedStatus = (verifyRes.order_status as Order['order_status']) || 'Pending';
        paymentStatus = verifyRes.payment_status || 'Completed';

        // Optional frontend Nodemailer order confirmation trigger ONLY after payment verification
        if (user?.email) {
          fetch('/api/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'order_receipt',
              to: user.email,
              name: user.first_name || 'Customer',
              orderId: finalOrderId,
              ...receiptSnapshot,
            }),
          }).catch(() => {});
        }
      }

      const orderedLines = cart.map((line) => ({
        product_id: line.product_id,
        product_name: line.product.product_name,
        quantity: line.quantity,
        unit_price: Number(line.product.price),
      }));

      setCart([]);
      try {
        localStorage.removeItem('shopit_cart');
      } catch {
        // ignore
      }
      setAppliedCoupon(null);
      setCouponInput('');
      setCardForm({ card_number: '', expiry: '', cvv: '', cardholder_name: '' });

      const newPlacedOrder: Order = {
        order_id: finalOrderId,
        user_id: Number(user?.user_id || 0),
        total_amount: finalOrderTotal,
        order_status: approvedStatus,
        payment_method: checkoutForm.payment_method,
        payment_status: paymentStatus,
        payment_reference: isBankTransfer ? virtualAccount?.reference || null : null,
        order_date: new Date().toISOString().slice(0, 19).replace('T', ' '),
        shipping_address: checkoutForm.shipping_address,
        items: orderedLines,
      };
      setUserOrders((prev) => [newPlacedOrder, ...prev.filter((o) => Number(o.order_id) !== Number(finalOrderId))]);

      loadUserOrders();
      loadReferralData();

      if (isBankTransfer && capturedTransferData) {
        setTransferSuccessData(capturedTransferData);
        setTransferModalOpen(true);
        notify('Order reserved! Click verify once your bank transfer completes.');
      } else {
        navigateTo('confirmation');
        notify('Payment verified and order confirmed!');
      }
    } catch (err: any) {
      setCheckoutError(err.message || 'Checkout failed.');
    } finally {
      setCheckoutLoading(false);
    }
  }

  async function handleVerifyOrderPayment(
    orderId: string | number,
    paymentReference?: string | null,
    receiptPayload?: {
      items: { name: string; quantity: number; price: number | string }[];
      subtotal: number;
      discount: number;
      tax: number;
      total: number | string;
      shippingAddress: string;
      paymentMethod: string;
    },
    fromModal = false
  ) {
    setVerifyPaymentLoadingId(orderId);
    try {
      const verifyRes = await apiRequest('/api/checkout/verify-payment.php', 'POST', {
        order_id: Number(orderId),
        payment_reference: paymentReference || undefined,
      }, true);

      const confirmedStatus: Order['order_status'] = (verifyRes.order_status as Order['order_status']) || 'Pending';
      setUserOrders((prev) =>
        prev.map((o) =>
          Number(o.order_id) === Number(orderId)
            ? { ...o, order_status: confirmedStatus, payment_status: verifyRes.payment_status || 'Completed' }
            : o
        )
      );

      if (user?.email && receiptPayload) {
        fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'order_receipt',
            to: user.email,
            name: user.first_name || 'Customer',
            orderId,
            ...receiptPayload,
          }),
        }).catch(() => {});
      }

      loadUserOrders();
      notify(`Payment verified! Order #${orderId} is now approved for fulfillment.`);

      if (fromModal) {
        setTransferModalOpen(false);
        setLastOrderResult({
          order_id: orderId,
          total_amount: verifyRes.total_amount ?? transferSuccessData?.total_amount ?? 0,
        });
        navigateTo('confirmation');
      }
    } catch (err: any) {
      notify(err.message || 'Could not verify payment yet.');
    } finally {
      setVerifyPaymentLoadingId(null);
    }
  }

  async function handleNewsletterSubscribe(e: React.FormEvent, emailInput: string, resetFn?: () => void) {
    e.preventDefault();
    if (!emailInput || !emailInput.includes('@')) {
      notify('Please enter a valid email address.');
      return;
    }

    setNewsletterLoading(true);
    try {
      const res = await apiRequest('/api/newsletter/subscribe.php', 'POST', { email: emailInput });
      notify(res.message || (siteSettings.company_name ? `Subscribed to ${siteSettings.company_name} updates!` : 'Subscribed to updates!'));
      setNewsletterMsg(res.message || 'Subscribed successfully!');
      if (resetFn) resetFn();
      setNewsletterEmail('');
    } catch (err: any) {
      notify(err.message || 'Failed to subscribe.');
    } finally {
      setNewsletterLoading(false);
    }
  }

  const filteredProducts = shopProducts;

  return (
    <div className="min-h-screen bg-[#f5f5f1] text-[#14212b] selection:bg-[#e0ee56] flex flex-col justify-between">
      <div>
        <StorefrontHeader
          settings={siteSettings}
          view={view}
          onNavigate={(v) => navigateTo(v)}
          search={search}
          setSearch={setSearch}
          cartItemCount={cart.reduce((acc, l) => acc + l.quantity, 0)}
          onOpenCart={() => setCartOpen(true)}
          user={user}
          selectedCategory={selectedCategory}
          setSelectedCategory={(catId) => {
            setSelectedCategory(catId);
            setShopPage(1);
          }}
        />

        {/* Main Views Container */}
        <main>
          {view === 'home' && (
            <HomeView
              settings={siteSettings}
              products={products}
              categories={categories}
              productsLoading={productsLoading}
              productsError={productsError}
              categoriesLoading={categoriesLoading}
              onRetryProducts={loadInitialData}
              onBrowseCategory={(catId) => {
                setSelectedCategory(catId);
                setShopPage(1);
                navigateTo('shop');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBrowseAll={() => {
                setSelectedCategory(null);
                setShopPage(1);
                navigateTo('shop');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onProduct={openProduct}
              onAddToCart={addToCart}
              newsletterEmail={newsletterEmail}
              setNewsletterEmail={setNewsletterEmail}
              onNewsletterSubmit={(e) => handleNewsletterSubscribe(e, newsletterEmail)}
              newsletterLoading={newsletterLoading}
              newsletterMsg={newsletterMsg}
              stats={stats}
              recentDispatches={recentDispatches}
            />
          )}

          {view === 'shop' && (
            <ShopView
              settings={siteSettings}
              products={filteredProducts}
              categories={categories}
              productsLoading={productsLoading}
              productsError={productsError}
              onRetryProducts={() => loadShopProducts(shopPage, debouncedSearch, selectedCategory)}
              selectedCategory={selectedCategory}
              onSelectCategory={(catId) => {
                setSelectedCategory(catId);
                setShopPage(1);
              }}
              search={search}
              onSearchChange={setSearch}
              pagination={shopPagination}
              onPageChange={(p) => {
                setShopPage(p);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onProduct={openProduct}
              onAddToCart={addToCart}
            />
          )}

          {view === 'product' && (
            selectedProduct ? (
              <ProductDetailView
                settings={siteSettings}
                product={selectedProduct}
                onBack={() => navigateTo('shop')}
                onAddToCart={addToCart}
              />
            ) : (
              <div className="mx-auto max-w-xl my-16 px-4 py-8 border border-[#14212b]/15 bg-[#f5f5f1] text-center">
                <Package className="size-10 mx-auto mb-2 text-[#14212b]/40" />
                <h3 className="font-black text-base uppercase">Product Not Selected</h3>
                <p className="mt-1 text-xs text-[#14212b]/60">Please choose a product from the catalog.</p>
                <button
                  onClick={() => navigateTo('shop')}
                  className="mt-5 bg-[#14212b] text-[#e0ee56] px-5 py-2.5 text-xs font-black uppercase tracking-wider cursor-pointer hover:bg-[#1f3342]"
                >
                  Return to Catalog
                </button>
              </div>
            )
          )}

          {view === 'checkout' && (
            <CheckoutView
              settings={siteSettings}
              cart={cart}
              subtotal={subtotal}
              tax={tax}
              form={checkoutForm}
              setForm={setCheckoutForm}
              cardForm={cardForm}
              setCardForm={setCardForm}
              onSubmit={handleCheckout}
              loading={checkoutLoading}
              error={checkoutError}
              onBack={() => navigateTo('shop')}
              appliedCoupon={appliedCoupon}
              couponInput={couponInput}
              setCouponInput={setCouponInput}
              couponLoading={couponLoading}
              couponError={couponError}
              onApplyCoupon={handleApplyCoupon}
              onRemoveCoupon={handleRemoveCoupon}
              availableCoupons={referralData?.active_coupons || []}
              totalCartItems={totalCartItems}
              isCouponEligible={isCouponEligible}
              discountAmount={discountAmount}
              grandTotal={grandTotal}
              virtualAccount={virtualAccount}
              virtualAccountLoading={virtualAccountLoading}
              virtualAccountError={virtualAccountError}
              onRefreshVirtualAccount={() => fetchVirtualAccount(grandTotal)}
            />
          )}

          {view === 'confirmation' && lastOrderResult && (
            <OrderConfirmationView
              orderResult={lastOrderResult}
              onContinueShopping={() => { setSelectedCategory(null); navigateTo('shop'); }}
              onViewAccount={() => navigateTo('account')}
            />
          )}

          {view === 'account' && (
            <AccountView
              settings={siteSettings}
              user={user}
              mode={accountMode}
              setMode={(m) => {
                setAccountMode(m);
                setAuthError('');
                setSessionNotice('');
                setAuthForm({ first_name: '', last_name: '', email: '', password: '', referral_code: '' });
              }}
              form={authForm}
              setForm={setAuthForm}
              onSubmit={handleAuthSubmit}
              onLogout={handleLogout}
              loading={authLoading}
              error={authError}
              sessionNotice={sessionNotice}
              orders={userOrders}
              ordersLoading={ordersLoading}
              ordersPagination={ordersPagination}
              onOrdersPageChange={(p) => {
                setOrdersPage(p);
                loadUserOrders(p);
              }}
              onRefreshOrders={() => loadUserOrders(ordersPage)}
              onVerifyOrderPayment={(orderId, ref) => handleVerifyOrderPayment(orderId, ref)}
              verifyPaymentLoadingId={verifyPaymentLoadingId}
              referralData={referralData}
              referralLoading={referralLoading}
              onRefreshReferrals={loadReferralData}
              onNotify={notify}
            />
          )}

          {view === 'about' && (
            <AboutView
              settings={siteSettings}
              stats={stats}
              onBrowseProducts={() => {
                setSelectedCategory(null);
                navigateTo('shop');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBrowseCategories={() => {
                navigateTo('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {view === 'privacy' && (
            <PrivacyPolicyView
              settings={siteSettings}
              onBackToShop={() => {
                navigateTo('shop');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {view === 'delivery' && (
            <DeliveryReturnsView
              settings={siteSettings}
              onBackToShop={() => {
                navigateTo('shop');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </main>
      </div>

      {/* Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#14212b]/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="flex h-full w-full max-w-full sm:max-w-md flex-col bg-[#f5f5f1] border-l border-[#14212b]/20 text-[#14212b] shadow-2xl animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between border-b border-[#14212b]/15 p-5 bg-[#e8e8e1]/60">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9a4e2c]">Selected Items</p>
                <h3 className="text-xl font-black uppercase tracking-[-0.04em]">Shopping Bag</h3>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                className="grid size-8 place-items-center border border-[#14212b]/20 hover:bg-[#14212b] hover:text-[#e0ee56] transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 divide-y divide-[#14212b]/10">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <Package className="size-12 text-[#14212b]/20 mb-3" />
                  <p className="font-black text-sm uppercase">Your bag is empty</p>
                  <p className="mt-1 text-xs text-[#14212b]/60 max-w-xs">
                    Browse our products and add items in {siteSettings.currency_code} ({siteSettings.currency_symbol}).
                  </p>
                  <button
                    onClick={() => { setCartOpen(false); navigateTo('shop'); }}
                    className="mt-6 bg-[#14212b] text-[#e0ee56] px-5 py-2.5 text-xs font-black uppercase tracking-wider cursor-pointer"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                cart.map((line) => (
                  <div key={line.product_id} className="flex gap-4 py-4">
                    <div className="size-16 shrink-0 bg-[#e8e8e1] border border-[#14212b]/15 overflow-hidden flex items-center justify-center">
                      {line.product.image_url ? (
                        <img
                          src={line.product.image_url}
                          alt={line.product.product_name}
                          className="size-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <Package className="size-6 text-[#14212b]/30" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-black truncate">{line.product.product_name}</h4>
                      <p className="text-xs font-mono font-bold text-[#9a4e2c] mt-0.5">{money(line.product.price, siteSettings.currency_symbol)} each</p>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center border border-[#14212b]/20 bg-[#f5f5f1]">
                          <button
                            onClick={() => updateQuantity(line.product_id, -1)}
                            className="grid size-6 place-items-center hover:bg-[#e8e8e1] cursor-pointer"
                          >
                            <Minus className="size-3" />
                          </button>
                          <span className="w-8 text-center text-xs font-black">{line.quantity}</span>
                          <button
                            onClick={() => updateQuantity(line.product_id, 1)}
                            disabled={line.quantity >= line.product.stock_quantity}
                            className="grid size-6 place-items-center hover:bg-[#e8e8e1] disabled:opacity-30 cursor-pointer"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                        <button
                          onClick={() => updateQuantity(line.product_id, -line.quantity)}
                          className="text-[#9a4e2c] hover:text-[#783c21] p-1 cursor-pointer"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-[#14212b]/15 bg-[#e8e8e1] p-5 space-y-3">
                <div className="flex justify-between text-xs font-bold text-[#14212b]/70">
                  <span>Subtotal</span>
                  <span className="font-mono font-black">{money(subtotal, siteSettings.currency_symbol)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-[#14212b]/70">
                  <span>VAT ({siteSettings.vat_percent}%)</span>
                  <span className="font-mono font-black">{money(tax, siteSettings.currency_symbol)}</span>
                </div>
                <div className="flex justify-between text-base font-black border-t border-[#14212b]/15 pt-2">
                  <span>Total Due ({siteSettings.currency_code})</span>
                  <span className="font-mono text-lg text-[#9a4e2c]">{money(subtotal + tax, siteSettings.currency_symbol)}</span>
                </div>

                <button
                  onClick={() => {
                    setCartOpen(false);
                    navigateTo('checkout');
                  }}
                  className="w-full mt-2 bg-[#14212b] text-[#e0ee56] py-3.5 text-xs font-black uppercase tracking-[.15em] flex items-center justify-center gap-2 hover:bg-[#14212b]/90 cursor-pointer shadow-lg"
                >
                  Proceed to Checkout <ArrowRight className="size-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reusable Storefront Footer */}
      <StorefrontFooter
        settings={siteSettings}
        categories={categories}
        onSelectCategory={(id) => {
          setSelectedCategory(id > 0 ? id : null);
        }}
        onNavigate={(v) => {
          navigateTo(v);
        }}
        onNewsletterSubmit={handleNewsletterSubscribe}
        newsletterLoading={newsletterLoading}
      />

      {/* Floating scroll control */}
      <button
        onClick={() => {
          window.scrollTo({ top: showScrollDown ? document.documentElement.scrollHeight : 0, behavior: 'smooth' });
        }}
        aria-label={showScrollDown ? 'Scroll to bottom' : 'Back to top'}
        title={showScrollDown ? 'Scroll to bottom' : 'Back to top'}
        className="fixed bottom-6 right-6 z-40 flex items-center gap-2.5 bg-[#14212b] text-[#e0ee56] hover:bg-[#1a2d3c] border-2 border-[#e0ee56] px-4 py-3 sm:px-5 sm:py-3.5 rounded-none shadow-2xl transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer group"
      >
        {showScrollDown
          ? <ArrowDown className="size-5 text-[#e0ee56] group-hover:translate-y-0.5 transition-transform" />
          : <ArrowUp className="size-5 text-[#e0ee56] group-hover:-translate-y-0.5 transition-transform" />}
      </button>

      {/* Dynamic Bank Transfer Payment Verification Modal */}
      {transferModalOpen && transferSuccessData && (
        <TransferSuccessModal
          data={transferSuccessData}
          verifying={verifyPaymentLoadingId !== null && Number(verifyPaymentLoadingId) === Number(transferSuccessData.order_id)}
          onVerifyPayment={() =>
            handleVerifyOrderPayment(
              transferSuccessData.order_id,
              transferSuccessData.reference,
              transferSuccessData.receiptPayload,
              true
            )
          }
          onClose={() => setTransferModalOpen(false)}
          onViewOrders={() => {
            setTransferModalOpen(false);
            navigateTo('account');
          }}
          onContinueShopping={() => {
            setTransferModalOpen(false);
            setSelectedCategory(null);
            navigateTo('shop');
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-6 z-50 border border-[#14212b] bg-[#e0ee56] text-[#14212b] px-4 sm:px-5 py-3 text-xs font-black uppercase tracking-[0.14em] shadow-2xl animate-in slide-in-from-bottom-5 duration-200 max-w-[calc(100vw-2rem)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}


function HomeView({
  settings,
  products,
  categories,
  productsLoading,
  productsError,
  categoriesLoading,
  onRetryProducts,
  onBrowseCategory,
  onBrowseAll,
  onProduct,
  onAddToCart,
  newsletterEmail,
  setNewsletterEmail,
  onNewsletterSubmit,
  newsletterLoading,
  newsletterMsg,
  stats,
  recentDispatches,
}: {
  settings: SiteSettings;
  products: Product[];
  categories: Category[];
  productsLoading: boolean;
  productsError: string;
  categoriesLoading: boolean;
  onRetryProducts: () => void;
  onBrowseCategory: (catId: number) => void;
  onBrowseAll: () => void;
  onProduct: (p: Product) => void;
  onAddToCart: (p: Product) => void;
  newsletterEmail: string;
  setNewsletterEmail: (e: string) => void;
  onNewsletterSubmit: (e: React.FormEvent) => void;
  newsletterLoading: boolean;
  newsletterMsg: string;
  stats: PlatformStats | null;
  recentDispatches: RecentDispatch[];
}) {
  return (
    <>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-[#14212b] px-4 sm:px-6 py-16 sm:py-24 text-[#f5f5f1] md:py-32">
        <div className="mx-auto grid max-w-[1440px] gap-10 lg:gap-14 lg:grid-cols-[1.2fr_.8fr] lg:items-end">
          <div>
            <div className="mb-4 sm:mb-6 inline-flex flex-wrap items-center gap-2 border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#e0ee56]">
              <span>Direct Pricing · Fast Nationwide Delivery</span>
            </div>

            <h1 className="max-w-4xl text-[clamp(2.6rem,7vw,7.5rem)] font-black uppercase leading-[.88] sm:leading-[.84] tracking-[-0.08em] sm:tracking-[-0.09em]">
              Quality goods.<br />
              <span className="text-[#e0ee56]">{settings.tagline}</span>
            </h1>

            <p className="mt-6 max-w-xl text-sm sm:text-base leading-relaxed text-white/70">
              Discover quality food stuff, everyday groceries, stationery, consumer electronics, solar systems, home essentials, and workshop tools with transparent {settings.currency_code} ({settings.currency_symbol}) pricing.
            </p>

            <div className="mt-8 sm:mt-10 flex flex-wrap items-center gap-4">
              <button
                onClick={onBrowseAll}
                className="group flex items-center gap-4 bg-[#e0ee56] px-7 py-4 text-xs font-black uppercase tracking-[.16em] text-[#14212b] cursor-pointer hover:bg-[#d4e24a] shadow-xl"
              >
                Browse All Products <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>

            {/* Live Verified System Metrics (Direct from API) */}
            <div className="mt-12 pt-8 border-t border-white/15 grid grid-cols-3 gap-4 text-left">
              <div>
                <p className="text-xl sm:text-2xl font-black text-[#e0ee56]">
                  {stats ? stats.orders_delivered : 0}
                </p>
                <p className="text-[11px] text-white/50 uppercase font-bold tracking-wider mt-0.5">Orders Delivered</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-black text-white">
                  {stats ? stats.total_products : products.length}
                </p>
                <p className="text-[11px] text-white/50 uppercase font-bold tracking-wider mt-0.5">Verified Products</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-black text-white">
                  {stats ? stats.total_categories : categories.length}
                </p>
                <p className="text-[11px] text-white/50 uppercase font-bold tracking-wider mt-0.5">Categories</p>
              </div>
            </div>
          </div>

          <HeroCommerce3DShowcase
            stats={stats}
            categories={categories}
            products={products}
            recentDispatches={recentDispatches}
            categoriesLoading={categoriesLoading}
            onBrowseAll={onBrowseAll}
          />
        </div>
      </section>

      {/* 2. Category Filter Dropdown Bar */}
      <section className="border-b border-[#14212b]/15 bg-[#e8e8e1] px-4 sm:px-6 py-8 sm:py-10">
        <div className="mx-auto max-w-[1440px] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-[#9a4e2c]">
              <SlidersHorizontal className="size-3.5" />
              <span>Product Categories</span>
            </div>
            <h2 className="mt-1 text-2xl sm:text-4xl font-black uppercase tracking-tight text-[#14212b]">
              Filter by Category
            </h2>
            <p className="mt-1 text-xs text-[#14212b]/70 leading-relaxed">
              Select any of our {categories.length} verified sectors to view products with live stock and direct {settings.currency_code} ({settings.currency_symbol}) pricing.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
            <div className="relative w-full sm:w-80">
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    onBrowseCategory(parseInt(e.target.value, 10));
                  } else {
                    onBrowseAll();
                  }
                }}
                className="w-full appearance-none border-2 border-[#14212b] bg-[#f5f5f1] py-3.5 pl-4 pr-10 text-xs font-black uppercase tracking-wider outline-none focus:border-[#9a4e2c] cursor-pointer shadow-md"
              >
                <option value="">Choose a Product Category ({categories.length} Sectors)</option>
                {categories.map((cat) => (
                  <option key={cat.category_id} value={String(cat.category_id)}>
                    {cat.category_name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-4 size-4 text-[#14212b]" />
            </div>

            <button
              onClick={onBrowseAll}
              className="bg-[#14212b] text-[#e0ee56] hover:bg-[#1f3342] px-6 py-3.5 text-xs font-black uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap shadow-md text-center"
            >
              All Products
            </button>
          </div>
        </div>
      </section>

      {/* 3. Featured Products with Naira Pricing */}
      <section className="bg-[#e8e8e1] px-4 sm:px-6 py-14 sm:py-20 border-y border-[#14212b]/15">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a4e2c]">Popular Items</p>
              <h2 className="mt-2 text-3xl sm:text-5xl font-black uppercase tracking-tight">Featured In-Demand Products</h2>
            </div>
            <button
              onClick={onBrowseAll}
              className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[.14em] text-[#14212b] hover:text-[#9a4e2c] cursor-pointer"
            >
              View Full Catalog <ArrowRight className="size-4" />
            </button>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {productsLoading ? (
              <>
                {[1, 2, 3, 4].map((i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </>
            ) : productsError ? (
              <div className="col-span-full border border-[#9a4e2c]/30 bg-[#fee2e2]/50 p-8 text-center text-[#991b1b]">
                <AlertCircle className="size-8 mx-auto mb-2 text-[#9a4e2c]" />
                <h4 className="font-black uppercase tracking-wider text-sm">Product Catalog Temporarily Unavailable</h4>
                <p className="text-xs text-[#14212b]/70 mt-1 max-w-md mx-auto">{productsError}</p>
                <button
                  onClick={onRetryProducts}
                  className="mt-4 inline-flex items-center gap-2 bg-[#14212b] text-[#e0ee56] px-4 py-2 text-xs font-black uppercase tracking-wider hover:bg-[#1f3342] cursor-pointer"
                >
                  <RefreshCw className="size-3.5" /> Retry Loading Products
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="col-span-full py-12 text-center text-sm text-[#14212b]/60">
                <Package className="size-10 mx-auto mb-2 text-[#14212b]/30" />
                No products available at the moment.
              </div>
            ) : (
              products.slice(0, 8).map((p) => (
                <ProductCard key={p.product_id} product={p} onProduct={onProduct} currencySymbol={settings.currency_symbol} />
              ))
            )}
          </div>
        </div>
      </section>

      {/* 4. Advantages / Why Us */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 py-16 sm:py-24">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a4e2c]">The {settings.company_name} Advantage</p>
          <h2 className="mt-2 text-3xl sm:text-5xl font-black uppercase tracking-tight">Why Shop with Us</h2>
          <p className="mt-3 text-sm text-[#14212b]/70">
            Delivering quality goods with verified pricing, secure settlement, and reliable nationwide fulfillment.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-6 flex flex-col justify-between">
            <div className="size-12 bg-[#14212b] text-[#e0ee56] grid place-items-center mb-6">
              <Zap className="size-6" />
            </div>
            <div>
              <h3 className="text-lg font-black uppercase tracking-tight">Direct Pricing</h3>
              <p className="mt-2 text-xs text-[#14212b]/70 leading-relaxed">
                Enjoy transparent {settings.currency_code} ({settings.currency_symbol}) pricing directly mapped to actual inventory without hidden markups.
              </p>
            </div>
          </div>

          <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-6 flex flex-col justify-between">
            <div className="size-12 bg-[#14212b] text-[#e0ee56] grid place-items-center mb-6">
              <ShieldCheck className="size-6" />
            </div>
            <div>
              <h3 className="text-lg font-black uppercase tracking-tight">Secure Payment</h3>
              <p className="mt-2 text-xs text-[#14212b]/70 leading-relaxed">
                Pay securely using Bank Transfer, Debit Card, or Corporate Invoice with instant payment receipts.
              </p>
            </div>
          </div>

          <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-6 flex flex-col justify-between">
            <div className="size-12 bg-[#14212b] text-[#e0ee56] grid place-items-center mb-6">
              <Truck className="size-6" />
            </div>
            <div>
              <h3 className="text-lg font-black uppercase tracking-tight">Fast Dispatch</h3>
              <p className="mt-2 text-xs text-[#14212b]/70 leading-relaxed">
                Prompt order processing with rapid door-to-door delivery across Lagos, Abuja, and all Nigerian states.
              </p>
            </div>
          </div>

          <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-6 flex flex-col justify-between">
            <div className="size-12 bg-[#14212b] text-[#e0ee56] grid place-items-center mb-6">
              <Building2 className="size-6" />
            </div>
            <div>
              <h3 className="text-lg font-black uppercase tracking-tight">Bulk Orders &amp; Invoicing</h3>
              <p className="mt-2 text-xs text-[#14212b]/70 leading-relaxed">
                Ideal for both individual buyers and commercial accounts requiring bulk purchases and itemized invoices.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Customer Testimonials (No Star Icons) */}
      <section className="bg-[#14212b] px-4 sm:px-6 py-16 sm:py-24 text-[#f5f5f1]">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/15 pb-6 mb-12">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#e0ee56]">Customer Feedback</p>
              <h2 className="mt-2 text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">What Our Customers Say</h2>
            </div>
            <p className="text-xs text-white/50 font-bold">Feedback from buyers across Nigeria</p>
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            <div className="border border-white/15 bg-white/5 p-6 space-y-4">
              <Quote className="size-6 text-[#e0ee56] opacity-60" />
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                "{settings.company_name}'s solar hardware pricing enabled our firm to execute our 200kW installation smoothly with significant cost savings."
              </p>
              <div className="pt-3 border-t border-white/10">
                <p className="text-xs font-black text-white">Engr. Tunde Adeleke</p>
                <p className="text-[10px] text-white/50 uppercase font-mono">Lagos, Nigeria</p>
              </div>
            </div>

            <div className="border border-white/15 bg-white/5 p-6 space-y-4">
              <Quote className="size-6 text-[#e0ee56] opacity-60" />
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                "Real stock visibility is wonderful. Fast delivery and the products were exactly as described on the website."
              </p>
              <div className="pt-3 border-t border-white/10">
                <p className="text-xs font-black text-white">Chidinma Okoye</p>
                <p className="text-[10px] text-white/50 uppercase font-mono">Port Harcourt, Nigeria</p>
              </div>
            </div>

            <div className="border border-white/15 bg-white/5 p-6 space-y-4">
              <Quote className="size-6 text-[#e0ee56] opacity-60" />
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                "The automated order confirmation and instant invoice generation made our company purchasing process hassle-free."
              </p>
              <div className="pt-3 border-t border-white/10">
                <p className="text-xs font-black text-white">Alhaji Bello Mohammed</p>
                <p className="text-[10px] text-white/50 uppercase font-mono">Kano, Nigeria</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Newsletter Banner Section */}
      <section className="bg-[#e0ee56] px-4 sm:px-6 py-14 sm:py-20 text-[#14212b]">
        <div className="mx-auto max-w-[1440px] grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-[#9a4e2c]">Stay Updated</p>
            <h2 className="mt-2 text-3xl sm:text-5xl font-black uppercase tracking-tight">
              Subscribe to Our Newsletter
            </h2>
            <p className="mt-3 text-sm text-[#14212b]/80 leading-relaxed max-w-lg">
              Join our community to receive updates on new product arrivals, seasonal promotions, and special discount offers.
            </p>
          </div>

          <div className="bg-[#14212b] p-6 sm:p-8 text-[#f5f5f1] shadow-2xl">
            <h3 className="text-lg font-black uppercase text-white mb-2">Subscribe to Offers</h3>
            <p className="text-xs text-white/60 mb-4">No spam. Unsubscribe anytime.</p>

            <form onSubmit={onNewsletterSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="flex-1 border border-white/20 bg-[#1b2b38] px-4 py-3.5 text-xs text-white outline-none focus:border-[#e0ee56] placeholder:text-white/40"
              />
              <button
                disabled={newsletterLoading}
                className="bg-[#e0ee56] text-[#14212b] px-6 py-3.5 text-xs font-black uppercase tracking-wider hover:bg-[#d4e24a] cursor-pointer disabled:opacity-50 transition-colors whitespace-nowrap flex items-center justify-center gap-2"
              >
                {newsletterLoading ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Subscribing...</span>
                  </>
                ) : (
                  'Subscribe'
                )}
              </button>
            </form>
            {newsletterMsg && (
              <p className="mt-3 text-xs text-[#e0ee56] font-bold">{newsletterMsg}</p>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function ProductCardSkeleton() {
  return (
    <div className="flex flex-col h-full bg-[#f5f5f1] border border-[#14212b]/15 p-4">
      <Skeleton className="aspect-4/3 w-full mb-4" />
      <div className="space-y-2 flex-1">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
      </div>
      <div className="mt-4 pt-3 border-t border-[#14212b]/10 flex justify-between items-center">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-3 w-16" />
      </div>
    </div>
  );
}

function ProductCard({
  product,
  onProduct,
  currencySymbol = '₦',
}: {
  product: Product;
  onProduct: (p: Product) => void;
  currencySymbol?: string;
}) {
  const isOutOfStock = product.stock_quantity <= 0;
  const formattedStockDate = product.created_at
    ? new Date(product.created_at.replace(' ', 'T')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  return (
    <div
      onClick={() => onProduct(product)}
      className="group flex flex-col justify-between border border-[#14212b]/15 bg-[#f5f5f1] p-4 sm:p-5 transition-all hover:border-[#14212b] hover:shadow-xl cursor-pointer"
    >
      <div>
        <div className="relative aspect-4/3 w-full overflow-hidden bg-[#e8e8e1] border border-[#14212b]/10 flex items-center justify-center mb-4">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.product_name}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <Package className="size-10 text-[#14212b]/25" />
          )}

          {isOutOfStock ? (
            <span className="absolute top-2 right-2 bg-[#fee2e2] text-[#991b1b] text-[10px] font-black uppercase px-2 py-0.5 shadow-xs">
              Sold Out
            </span>
          ) : product.stock_quantity < 10 ? (
            <span className="absolute top-2 right-2 bg-[#f2cf96] text-[#6b4712] text-[10px] font-black uppercase px-2 py-0.5 shadow-xs">
              {product.stock_quantity} Left
            </span>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-[.15em]">
          <span className="text-[#9a4e2c] truncate">{product.category_name || 'General Product'}</span>
          {formattedStockDate && (
            <span className="text-[#14212b]/50 text-[9px] font-mono lowercase tracking-normal shrink-0 flex items-center gap-1">
              <Clock className="size-2.5" /> {formattedStockDate}
            </span>
          )}
        </div>
        <h3 className="mt-1 font-black text-base tracking-tight group-hover:text-[#9a4e2c] transition-colors line-clamp-1">
          {product.product_name}
        </h3>
        <p className="mt-1 text-xs text-[#14212b]/60 line-clamp-2 leading-relaxed">
          {product.description || 'Quality product specification.'}
        </p>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-[#14212b]/10 pt-4">
        <span className="text-base font-black font-mono text-[#14212b]">{money(product.price, currencySymbol)}</span>
        <span className="text-[10px] font-black uppercase tracking-wider text-[#14212b]/60 group-hover:text-[#14212b] group-hover:underline flex items-center gap-1">
          Inspect <ArrowRight className="size-3" />
        </span>
      </div>
    </div>
  );
}

function ShopView({
  settings,
  products,
  categories,
  productsLoading,
  productsError,
  onRetryProducts,
  selectedCategory,
  onSelectCategory,
  search,
  onSearchChange,
  pagination,
  onPageChange,
  onProduct,
  onAddToCart,
}: {
  settings: SiteSettings;
  products: Product[];
  categories: Category[];
  productsLoading: boolean;
  productsError: string;
  onRetryProducts: () => void;
  selectedCategory: number | null;
  onSelectCategory: (catId: number | null) => void;
  search: string;
  onSearchChange: (s: string) => void;
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
  onProduct: (p: Product) => void;
  onAddToCart: (p: Product) => void;
}) {
  return (
    <section className="mx-auto max-w-[1440px] px-3 sm:px-5 py-8 md:py-14">
      {/* Shop Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#14212b]/15 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a4e2c]">Live Products</p>
          <h1 className="mt-1 text-3xl sm:text-5xl font-black uppercase tracking-tight">Product Catalog ({settings.currency_symbol || '₦'})</h1>
        </div>
        <p className="text-xs text-[#14212b]/60 font-bold">
          Showing {products.length} of {pagination.total} products
        </p>
      </div>

      {/* Category & Search Filter Bar */}
      <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#e8e8e1] border border-[#14212b]/15 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-[#14212b]/80">
            <SlidersHorizontal className="size-4 text-[#9a4e2c]" />
            <span>Filter:</span>
          </div>

          <div className="relative min-w-[220px] sm:w-72">
            <select
              value={selectedCategory === null ? '' : String(selectedCategory)}
              onChange={(e) => onSelectCategory(e.target.value ? parseInt(e.target.value, 10) : null)}
              className="w-full appearance-none border border-[#14212b]/25 bg-[#f5f5f1] py-2.5 pl-3.5 pr-10 text-xs font-black uppercase tracking-wider outline-none focus:border-[#9a4e2c] cursor-pointer shadow-xs"
            >
              <option value="">All Categories ({categories.length} Sectors)</option>
              {categories.map((cat) => (
                <option key={cat.category_id} value={String(cat.category_id)}>
                  {cat.category_name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-3 size-4 text-[#14212b]/60" />
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 size-4 text-[#14212b]/50" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search products..."
              className="w-full border border-[#14212b]/25 bg-[#f5f5f1] py-2.5 pl-9 pr-8 text-xs font-medium outline-none focus:border-[#9a4e2c] shadow-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-2.5 text-[#14212b]/50 hover:text-[#14212b] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {(selectedCategory !== null || search !== '') && (
            <button
              onClick={() => {
                onSelectCategory(null);
                onSearchChange('');
              }}
              className="inline-flex items-center gap-1.5 bg-[#14212b] text-[#e0ee56] px-3.5 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-[#14212b]/85 cursor-pointer shadow-xs transition-colors"
            >
              <X className="size-3.5" /> Reset Filters
            </button>
          )}
        </div>

        <div className="text-xs font-bold text-[#14212b]/70 flex items-center gap-2">
          <span>Active Filter:</span>
          <span className="font-black text-[#14212b]">
            {selectedCategory === null
              ? 'All Products'
              : categories.find((c) => String(c.category_id) === String(selectedCategory))?.category_name || 'Selected Category'}
          </span>
          <span className="bg-[#14212b] text-[#e0ee56] px-2 py-0.5 text-[10px] font-black">
            {pagination.total} {pagination.total === 1 ? 'item' : 'items'}
          </span>
        </div>
      </div>

      {/* Grid */}
      <div className="mt-8 grid gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {productsLoading ? (
          <>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </>
        ) : productsError ? (
          <div className="col-span-full border border-[#9a4e2c]/30 bg-[#fee2e2]/50 p-12 text-center text-[#991b1b]">
            <AlertCircle className="size-10 mx-auto mb-3 text-[#9a4e2c]" />
            <h3 className="font-black uppercase tracking-wider text-base">Unable to Load Products</h3>
            <p className="text-xs text-[#14212b]/70 mt-1 max-w-md mx-auto">{productsError}</p>
            <button
              onClick={onRetryProducts}
              className="mt-5 inline-flex items-center gap-2 bg-[#14212b] text-[#e0ee56] px-5 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-[#1f3342] cursor-pointer"
            >
              <RefreshCw className="size-4" /> Retry Catalog
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="col-span-full py-20 text-center text-sm text-[#14212b]/60">
            <Package className="size-10 mx-auto mb-2 text-[#14212b]/30" />
            No products found matching the criteria.
          </div>
        ) : (
          products.map((p) => (
            <ProductCard key={p.product_id} product={p} onProduct={onProduct} currencySymbol={settings.currency_symbol} />
          ))
        )}
      </div>

      {!productsError && (
        <PaginationControls
          pagination={pagination}
          onPageChange={onPageChange}
          loading={productsLoading}
          label="products"
        />
      )}
    </section>
  );
}

function ProductDetailView({
  settings,
  product,
  onBack,
  onAddToCart,
}: {
  settings: SiteSettings;
  product: Product;
  onBack: () => void;
  onAddToCart: (p: Product, qty: number) => void;
}) {
  const [qty, setQty] = useState(1);
  const isOutOfStock = product.stock_quantity <= 0;

  return (
    <section className="mx-auto max-w-[1440px] px-3 sm:px-5 py-8 md:py-14">
      <button
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#14212b]/70 hover:text-[#14212b] cursor-pointer"
      >
        <ChevronLeft className="size-4" /> Back to Catalog
      </button>

      <div className="grid gap-8 lg:gap-12 lg:grid-cols-2">
        {/* Image Box */}
        <div className="relative aspect-4/3 sm:aspect-square w-full bg-[#e8e8e1] border border-[#14212b]/15 overflow-hidden flex items-center justify-center">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.product_name}
              className="size-full object-cover"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <Package className="size-20 text-[#14212b]/30" />
          )}

          {isOutOfStock ? (
            <div className="absolute inset-0 bg-[#14212b]/70 backdrop-blur-xs flex items-center justify-center">
              <span className="bg-[#fee2e2] text-[#991b1b] text-sm font-black uppercase px-4 py-2">
                Currently Out of Stock
              </span>
            </div>
          ) : null}
        </div>

        {/* Product Details */}
        <div className="flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-[.18em] text-[#9a4e2c]">
                Category: {product.category_name || 'General Product'}
              </span>
              <span className="text-xs text-[#14212b]/40">· SKU #{product.product_id}</span>
            </div>

            <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight">
              {product.product_name}
            </h1>

            <div className="mt-4 text-2xl sm:text-3xl font-mono font-black text-[#14212b]">
              {money(product.price, settings.currency_symbol)}
            </div>

            <p className="mt-6 text-sm sm:text-base leading-relaxed text-[#14212b]/75">
              {product.description || 'Quality product specification.'}
            </p>

            <div className="mt-8 border-t border-[#14212b]/15 pt-6 space-y-2 text-xs font-bold">
              <div className="flex justify-between">
                <span className="text-[#14212b]/60">Stock Availability</span>
                <span className={isOutOfStock ? 'text-red-600' : 'text-emerald-700'}>
                  {isOutOfStock ? '0 units (Sold Out)' : product.stock_quantity + ' units in stock'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#14212b]/60">Added to Supply</span>
                <span className="font-mono text-[#14212b]">
                  {product.created_at
                    ? new Date(product.created_at.replace(' ', 'T')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                    : 'Active Verified Stock'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#14212b]/60">Delivery</span>
                <span>Fast Nationwide Dispatch</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#14212b]/60">Currency</span>
                <span className="font-mono">{settings.currency_code} ({settings.currency_symbol})</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-[#14212b]/15 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <div className="flex items-center justify-center border border-[#14212b]/25 bg-[#f5f5f1]">
              <button
                onClick={() => setQty(Math.max(1, qty - 1))}
                disabled={isOutOfStock || qty <= 1}
                className="grid size-11 place-items-center hover:bg-[#e8e8e1] disabled:opacity-30 cursor-pointer"
              >
                <Minus className="size-4" />
              </button>
              <span className="w-12 text-center text-sm font-black">{qty}</span>
              <button
                onClick={() => setQty(Math.min(product.stock_quantity, qty + 1))}
                disabled={isOutOfStock || qty >= product.stock_quantity}
                className="grid size-11 place-items-center hover:bg-[#e8e8e1] disabled:opacity-30 cursor-pointer"
              >
                <Plus className="size-4" />
              </button>
            </div>

            <button
              onClick={() => onAddToCart(product, qty)}
              disabled={isOutOfStock}
              className="flex-1 bg-[#14212b] text-[#e0ee56] py-3.5 px-6 text-xs font-black uppercase tracking-[.15em] flex items-center justify-center gap-2 hover:bg-[#14212b]/90 disabled:opacity-40 cursor-pointer shadow-lg transition-all"
            >
              <ShoppingCart className="size-4" />
              {isOutOfStock ? 'Out of Stock' : 'Add to Shopping Bag'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function CheckoutView({
  settings,
  cart,
  subtotal,
  tax,
  form,
  setForm,
  cardForm,
  setCardForm,
  onSubmit,
  loading,
  error,
  onBack,
  appliedCoupon,
  couponInput,
  setCouponInput,
  couponLoading,
  couponError,
  onApplyCoupon,
  onRemoveCoupon,
  availableCoupons,
  totalCartItems,
  isCouponEligible,
  discountAmount,
  grandTotal,
  virtualAccount,
  virtualAccountLoading,
  virtualAccountError,
  onRefreshVirtualAccount,
}: {
  settings: SiteSettings;
  cart: CartLine[];
  subtotal: number;
  tax: number;
  form: { shipping_address: string; payment_method: string };
  setForm: React.Dispatch<React.SetStateAction<{ shipping_address: string; payment_method: string }>>;
  cardForm: { card_number: string; expiry: string; cvv: string; cardholder_name: string };
  setCardForm: React.Dispatch<React.SetStateAction<{ card_number: string; expiry: string; cvv: string; cardholder_name: string }>>;
  onSubmit: (e: React.FormEvent) => void;
  loading: boolean;
  error: string;
  onBack: () => void;
  appliedCoupon: Coupon | null;
  couponInput: string;
  setCouponInput: (v: string) => void;
  couponLoading: boolean;
  couponError: string;
  onApplyCoupon: (code?: string) => void;
  onRemoveCoupon: () => void;
  availableCoupons: Coupon[];
  totalCartItems: number;
  isCouponEligible: boolean;
  discountAmount: number;
  grandTotal: number;
  virtualAccount: {
    bank_name: string;
    account_number: string;
    account_name: string;
    amount: number;
    reference: string;
    expires_in_minutes: number;
    expires_at: string;
  } | null;
  virtualAccountLoading: boolean;
  virtualAccountError: string;
  onRefreshVirtualAccount: () => void;
}) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  function copyToClipboard(text: string, fieldKey: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldKey);
      setTimeout(() => setCopiedField(null), 2500);
    }
  }

  function formatCardNumber(value: string) {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || '';
    const parts = [];
    for (let i = 0, len = match.length; i += 4, i < len;) {
      // no-op loop safeguard
    }
    const chunks = [];
    for (let i = 0; i < match.length; i += 4) {
      chunks.push(match.substring(i, i + 4));
    }
    return chunks.length ? chunks.join(' ') : v;
  }

  function formatExpiry(value: string) {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    if (v.length >= 2) {
      return `${v.slice(0, 2)}/${v.slice(2, 4)}`;
    }
    return v;
  }

  return (
    <section className="mx-auto max-w-[1440px] px-3 sm:px-5 py-8 md:py-14">
      <button
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#14212b]/70 hover:text-[#14212b] cursor-pointer"
      >
        <ChevronLeft className="size-4" /> Back to Catalog
      </button>

      <div className="border-b border-[#14212b]/15 pb-6 mb-8">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a4e2c]">Order Fulfillment</p>
        <h1 className="mt-1 text-3xl sm:text-5xl font-black uppercase tracking-tight">Checkout ({settings.currency_symbol || '₦'})</h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.2fr_.8fr]">
        <div>
          {error && (
            <div className="mb-6 flex items-start gap-2 bg-[#fee2e2] border border-[#991b1b]/20 p-4 text-xs text-[#991b1b]">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={onSubmit} className="flex flex-col gap-6">
            <div className="border border-[#14212b]/15 bg-[#e8e8e1] p-5 sm:p-6">
              <h3 className="font-black uppercase tracking-tight text-base mb-4">1. Delivery Address</h3>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">
                  Shipping Address (Home / Office / Facility)
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.shipping_address}
                  onChange={(e) => setForm({ ...form, shipping_address: e.target.value })}
                  placeholder="Street Address, City, State (e.g. 14 Marina Road, Lagos Island, Lagos)"
                  className="w-full border border-[#14212b]/20 bg-[#f5f5f1] p-3 text-xs outline-none focus:border-[#9a4e2c]"
                />
              </div>
            </div>

            <div className="border border-[#14212b]/15 bg-[#e8e8e1] p-5 sm:p-6">
              <h3 className="font-black uppercase tracking-tight text-base mb-4">2. Payment Method (NGN)</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                {['Bank Transfer', 'Debit Card', 'Corporate Invoice'].map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setForm({ ...form, payment_method: method })}
                    className={
                      'p-3 text-left text-xs font-bold border transition-colors cursor-pointer ' +
                      (form.payment_method === method
                        ? 'bg-[#14212b] text-[#e0ee56] border-[#14212b]'
                        : 'bg-[#f5f5f1] border-[#14212b]/20 hover:bg-[#e8e8e1]')
                    }
                  >
                    {method}
                  </button>
                ))}
              </div>

              {/* Dynamic Bank Transfer Virtual Account Details */}
              {form.payment_method === 'Bank Transfer' && (
                <div className="mt-4 border-t border-[#14212b]/15 pt-4 bg-[#f5f5f1] p-4 sm:p-5 border border-[#14212b]/20 space-y-4 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-[#14212b]/10">
                    <span className="text-xs font-black uppercase tracking-wider text-[#14212b] flex items-center gap-1.5">
                      <Building2 className="size-4 text-[#9a4e2c]" /> Generated Virtual Transfer Account
                    </span>
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded flex items-center gap-1">
                      <Timer className="size-3" /> Valid for 30 Mins
                    </span>
                  </div>

                  {virtualAccountLoading ? (
                    <div className="p-8 text-center space-y-2 bg-[#e8e8e1]/60 border border-[#14212b]/10">
                      <Loader2 className="size-6 animate-spin mx-auto text-[#14212b]" />
                      <p className="text-xs font-black uppercase tracking-wider text-[#14212b]">
                        Generating Dynamic Virtual Account...
                      </p>
                      <p className="text-[11px] text-[#14212b]/60">
                        Assigning settlement bank node and unique payment reference...
                      </p>
                    </div>
                  ) : virtualAccountError ? (
                    <div className="p-4 bg-red-50 border border-red-300 text-red-900 text-xs space-y-3">
                      <p className="font-bold">{virtualAccountError}</p>
                      <button
                        type="button"
                        onClick={onRefreshVirtualAccount}
                        className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider bg-[#14212b] text-[#e0ee56] px-3.5 py-1.5 cursor-pointer hover:bg-[#1f3342]"
                      >
                        <RefreshCw className="size-3" /> Retry Generation
                      </button>
                    </div>
                  ) : virtualAccount ? (
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Bank Partner */}
                        <div className="p-3 bg-white border border-[#14212b]/15">
                          <span className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/60">
                            Bank Name
                          </span>
                          <span className="font-mono font-black text-sm text-[#14212b] mt-0.5 block">
                            {virtualAccount.bank_name}
                          </span>
                        </div>

                        {/* Beneficiary */}
                        <div className="p-3 bg-white border border-[#14212b]/15">
                          <span className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/60">
                            Beneficiary / Account Name
                          </span>
                          <span className="font-bold text-xs text-[#14212b] mt-0.5 block truncate">
                            {virtualAccount.account_name}
                          </span>
                        </div>
                      </div>

                      {/* 10-Digit Account Number with 1-Click Copy */}
                      <div className="p-3.5 bg-white border-2 border-[#14212b] flex items-center justify-between gap-3">
                        <div>
                          <span className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/60">
                            10-Digit Virtual Account Number
                          </span>
                          <span className="font-mono font-black text-lg sm:text-2xl tracking-wider text-[#14212b]">
                            {virtualAccount.account_number}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(virtualAccount.account_number, 'account')}
                          className={
                            'inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-black uppercase tracking-wider transition-colors cursor-pointer shrink-0 ' +
                            (copiedField === 'account'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#14212b] text-[#e0ee56] hover:bg-[#1f3342]')
                          }
                        >
                          {copiedField === 'account' ? (
                            <>
                              <Check className="size-3.5" /> Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" /> Copy Account
                            </>
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Amount with Copy */}
                        <div className="p-3 bg-white border border-[#14212b]/15 flex items-center justify-between gap-2">
                          <div>
                            <span className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/60">
                              Exact Amount to Pay
                            </span>
                            <span className="font-mono font-black text-sm text-[#14212b]">
                              {money(grandTotal)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(String(grandTotal), 'amount')}
                            className="text-xs font-bold text-[#14212b]/70 hover:text-[#14212b] flex items-center gap-1 cursor-pointer"
                          >
                            {copiedField === 'amount' ? (
                              <span className="text-emerald-700 font-black">Copied</span>
                            ) : (
                              <>
                                <Copy className="size-3" /> Copy
                              </>
                            )}
                          </button>
                        </div>

                        {/* Reference with Copy */}
                        <div className="p-3 bg-white border border-[#14212b]/15 flex items-center justify-between gap-2">
                          <div>
                            <span className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/60">
                              Transfer Reference
                            </span>
                            <span className="font-mono font-bold text-xs text-[#9a4e2c]">
                              {virtualAccount.reference}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(virtualAccount.reference, 'ref')}
                            className="text-xs font-bold text-[#14212b]/70 hover:text-[#14212b] flex items-center gap-1 cursor-pointer"
                          >
                            {copiedField === 'ref' ? (
                              <span className="text-emerald-700 font-black">Copied</span>
                            ) : (
                              <>
                                <Copy className="size-3" /> Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="text-[11px] text-[#14212b]/80 leading-relaxed bg-[#e8e8e1]/80 p-3 border border-[#14212b]/10">
                        <p>
                          <strong>Instructions:</strong> Open your banking app, internet banking, or bank USSD menu, and transfer the exact amount of <strong>{money(grandTotal)}</strong> to the virtual account details above. Once the transfer is completed, click <strong>"I Have Transferred the Money"</strong> below to veify your order.
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Card Details Input Section if Debit Card or Credit Card is selected */}
              {(form.payment_method === 'Debit Card' || form.payment_method === 'Credit Card') && (
                <div className="mt-4 border-t border-[#14212b]/15 pt-4 bg-[#f5f5f1] p-4 border border-[#14212b]/20 space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-[#14212b]/10">
                    <span className="text-xs font-black uppercase tracking-wider text-[#14212b] flex items-center gap-1.5">
                      <CreditCard className="size-4 text-[#9a4e2c]" /> Enter Card Information
                    </span>
                    <span className="text-[10px] font-bold text-[#14212b]/60 flex items-center gap-1">
                      <Lock className="size-3 text-emerald-600" /> 256-Bit Encrypted
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">
                      Cardholder Name
                    </label>
                    <input
                      type="text"
                      required
                      value={cardForm.cardholder_name}
                      onChange={(e) => setCardForm({ ...cardForm, cardholder_name: e.target.value })}
                      placeholder="e.g. OLUWASEUN ADEYEMI"
                      className="w-full border border-[#14212b]/20 bg-white p-2.5 text-xs font-bold outline-none focus:border-[#9a4e2c] uppercase"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">
                      Card Number (16 Digits)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={19}
                      value={cardForm.card_number}
                      onChange={(e) => setCardForm({ ...cardForm, card_number: formatCardNumber(e.target.value) })}
                      placeholder="0000 0000 0000 0000"
                      className="w-full border border-[#14212b]/20 bg-white p-2.5 text-xs font-mono font-bold outline-none focus:border-[#9a4e2c]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">
                        Expiry (MM/YY)
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={5}
                        value={cardForm.expiry}
                        onChange={(e) => setCardForm({ ...cardForm, expiry: formatExpiry(e.target.value) })}
                        placeholder="MM/YY"
                        className="w-full border border-[#14212b]/20 bg-white p-2.5 text-xs font-mono font-bold outline-none focus:border-[#9a4e2c]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">
                        CVV / CVC (3 Digits)
                      </label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        value={cardForm.cvv}
                        onChange={(e) => setCardForm({ ...cardForm, cvv: e.target.value.replace(/\D/g, '').slice(0, 3) })}
                        placeholder="•••"
                        className="w-full border border-[#14212b]/20 bg-white p-2.5 text-xs font-mono font-bold outline-none focus:border-[#9a4e2c]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Coupon & Referral Rewards Redemption */}
            <div className="border border-[#14212b]/15 bg-[#e8e8e1] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-black uppercase tracking-tight text-base flex items-center gap-2">
                  <Tag className="size-4 text-[#9a4e2c]" /> 3. Referral Coupons & Discounts
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-[#14212b] text-[#e0ee56] px-2 py-0.5">
                  1 Coupon per checkout
                </span>
              </div>

              {/* Min 3 Items Notice */}
              <div
                className={
                  'p-3 mb-4 text-xs flex items-start gap-2.5 border ' +
                  (isCouponEligible
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-amber-50 border-amber-300 text-amber-900')
                }
              >
                {isCouponEligible ? (
                  <CheckCheck className="size-4 shrink-0 mt-0.5 text-emerald-700" />
                ) : (
                  <AlertCircle className="size-4 shrink-0 mt-0.5 text-amber-700" />
                )}
                <div>
                  <p className="font-bold">
                    {isCouponEligible
                      ? `Cart Qualified (${totalCartItems} items in cart)`
                      : `Cart Requires Minimum 3 Items (Currently: ${totalCartItems})`}
                  </p>
                  <p className="text-[11px] opacity-90 mt-0.5">
                    {isCouponEligible
                      ? 'You meet the 3-product threshold. Referral discount will be applied to your order subtotal.'
                      : `Referral coupons strictly require a minimum of 3 items in your shopping bag. Add ${3 - totalCartItems} more item(s) to activate coupon.`}
                  </p>
                </div>
              </div>

              {appliedCoupon ? (
                <div className="border border-emerald-500 bg-emerald-100/70 p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-8 place-items-center bg-emerald-700 text-white font-mono font-black text-xs rounded">
                      %{appliedCoupon.discount_percent}
                    </span>
                    <div>
                      <p className="font-mono font-black text-xs text-emerald-950">
                        {appliedCoupon.code}
                      </p>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                        {appliedCoupon.discount_percent}% Discount Unlocked
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onRemoveCoupon}
                    className="text-xs font-black uppercase text-red-700 hover:text-red-900 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="ENTER COUPON CODE"
                      className="flex-1 border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-2.5 text-xs font-mono font-black tracking-wider outline-none focus:border-[#9a4e2c]"
                    />
                    <button
                      type="button"
                      onClick={() => onApplyCoupon()}
                      disabled={couponLoading || !couponInput.trim()}
                      className="bg-[#14212b] text-[#e0ee56] px-5 py-2.5 text-xs font-black uppercase tracking-wider disabled:opacity-40 cursor-pointer hover:bg-[#1f3342] transition-colors"
                    >
                      {couponLoading ? <Loader2 className="size-3.5 animate-spin" /> : 'Apply'}
                    </button>
                  </div>

                  {couponError && (
                    <p className="text-xs font-bold text-red-700">{couponError}</p>
                  )}

                  {availableCoupons.length > 0 && (
                    <div className="pt-2 border-t border-[#14212b]/10">
                      <p className="text-[10px] font-black uppercase tracking-wider text-[#14212b]/60 mb-2">
                        Your Active Wallet Coupons (Click to Apply):
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {availableCoupons.map((c) => {
                          const expiry = formatCouponExpiry(c.expires_at, c.is_used, c.is_expired);
                          return (
                            <button
                              key={c.coupon_id}
                              type="button"
                              onClick={() => onApplyCoupon(c.code)}
                              className="inline-flex items-center gap-1.5 border border-[#14212b]/20 bg-[#f5f5f1] px-2.5 py-1 text-xs font-mono font-bold hover:bg-[#14212b] hover:text-[#e0ee56] transition-colors cursor-pointer"
                            >
                              <Ticket className="size-3 text-[#9a4e2c]" />
                              <span>{c.code}</span>
                              <span className="font-sans text-[10px] font-black bg-[#e8e8e1] text-[#14212b] px-1 py-0.2">
                                {c.discount_percent}% OFF
                              </span>
                              <span className="font-sans text-[9px] font-bold text-amber-800 bg-amber-100 px-1 py-0.2 rounded flex items-center gap-0.5">
                                <Clock className="size-2.5" /> {expiry.text}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              disabled={loading || cart.length === 0}
              className="bg-[#14212b] text-[#e0ee56] py-4 text-xs font-black uppercase tracking-[.16em] disabled:opacity-40 cursor-pointer hover:bg-[#14212b]/90 shadow-xl flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Processing Order...</span>
                </>
              ) : form.payment_method === 'Bank Transfer' ? (
                `I Have Transferred the Money (${money(grandTotal)})`
              ) : (
                'Place Order (₦)'
              )}
            </button>
          </form>
        </div>

        {/* Order Summary */}
        <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-5 sm:p-6 h-fit">
          <h3 className="font-black uppercase tracking-tight text-base pb-4 border-b border-[#14212b]/15">
            Order Summary ({totalCartItems} Items)
          </h3>

          <div className="divide-y divide-[#14212b]/10 my-4 max-h-60 overflow-y-auto pr-2">
            {cart.map((line) => (
              <div key={line.product_id} className="py-3 flex justify-between items-center text-xs">
                <div>
                  <p className="font-bold">{line.product.product_name}</p>
                  <p className="text-[10px] text-[#14212b]/60">Qty: {line.quantity} × {money(line.product.price, settings.currency_symbol)}</p>
                </div>
                <span className="font-mono font-black">{money(Number(line.product.price) * line.quantity, settings.currency_symbol)}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-[#14212b]/15 pt-4 space-y-2 text-xs">
            <div className="flex justify-between text-[#14212b]/70">
              <span>Subtotal</span>
              <span className="font-mono font-black">{money(subtotal, settings.currency_symbol)}</span>
            </div>

            {appliedCoupon && isCouponEligible && discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold bg-emerald-50 p-1.5 -mx-1.5">
                <span className="flex items-center gap-1">
                  <Tag className="size-3" /> Referral Discount ({appliedCoupon.discount_percent}%)
                </span>
                <span className="font-mono font-black">-{money(discountAmount, settings.currency_symbol)}</span>
              </div>
            )}

            <div className="flex justify-between text-[#14212b]/70">
              <span>VAT ({settings.vat_percent}%)</span>
              <span className="font-mono font-black">{money(tax, settings.currency_symbol)}</span>
            </div>
            <div className="flex justify-between text-base font-black border-t border-[#14212b]/15 pt-3">
              <span>Total Due ({settings.currency_code})</span>
              <span className="font-mono text-lg text-[#9a4e2c]">{money(grandTotal, settings.currency_symbol)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TransferSuccessModal({
  data,
  verifying,
  onVerifyPayment,
  onClose,
  onViewOrders,
  onContinueShopping,
}: {
  data: {
    order_id: string | number;
    total_amount: number | string;
    reference?: string;
    bank_name?: string;
    account_number?: string;
  };
  verifying: boolean;
  onVerifyPayment: () => void;
  onClose: () => void;
  onViewOrders: () => void;
  onContinueShopping: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14212b]/70 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-[#f5f5f1] border-2 border-[#14212b] p-6 sm:p-8 text-[#14212b] shadow-2xl animate-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 grid size-8 place-items-center border border-[#14212b]/20 hover:bg-[#14212b] hover:text-[#e0ee56] transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="size-4" />
        </button>

        <div className="text-center">
          <div className="size-16 bg-amber-500 text-white grid place-items-center mx-auto rounded-full mb-4 shadow-lg ring-4 ring-amber-100">
            <ShieldCheck className="size-8 stroke-[2.5]" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#9a4e2c]">Step 2 of 2: Payment Verification</p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-black uppercase tracking-tight">Verify Bank Transfer</h2>
          <p className="mt-2 text-xs text-[#14212b]/75 leading-relaxed">
            Your order <strong className="font-mono">#{data.order_id}</strong> has been reserved in <strong>Awaiting Payment</strong> status. Confirm verification below to settle payment and approve dispatch.
          </p>
        </div>

        <div className="my-6 border border-[#14212b]/15 bg-[#e8e8e1] p-4 sm:p-5 space-y-3 text-xs">
          <div className="flex justify-between items-center pb-2.5 border-b border-[#14212b]/10">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#14212b]/60">Order Reference</span>
            <span className="font-mono font-black text-sm text-[#14212b]">#{data.order_id}</span>
          </div>

          {data.reference && (
            <div className="flex justify-between items-center pb-2.5 border-b border-[#14212b]/10">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#14212b]/60">Payment Reference</span>
              <span className="font-mono font-bold text-xs text-[#9a4e2c]">{data.reference}</span>
            </div>
          )}

          {data.bank_name && (
            <div className="flex justify-between items-center pb-2.5 border-b border-[#14212b]/10">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#14212b]/60">Settlement Partner</span>
              <span className="font-bold text-xs">{data.bank_name}</span>
            </div>
          )}

          <div className="flex justify-between items-center pt-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#14212b]/60">Amount to Verify</span>
            <span className="font-mono font-black text-base text-[#14212b]">{money(data.total_amount)}</span>
          </div>
        </div>

        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs mb-6 flex items-start gap-2.5">
          <ShieldCheck className="size-4 text-emerald-700 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            Orders stay <strong>Awaiting Payment</strong> until payment settlement passes verification. Your official receipt is sent immediately upon verification.
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onVerifyPayment}
            disabled={verifying}
            className="w-full bg-emerald-700 text-white py-3.5 px-4 text-xs font-black uppercase tracking-wider hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-lg"
          >
            {verifying ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Verifying Settlement...
              </>
            ) : (
              <>
                <Check className="size-4" /> Verify &amp; Confirm Transfer Now
              </>
            )}
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onViewOrders}
              disabled={verifying}
              className="w-full bg-[#14212b] text-[#e0ee56] py-3 px-4 text-xs font-black uppercase tracking-wider hover:bg-[#1f3342] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Package className="size-4" /> Verify Later in Account
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              disabled={verifying}
              className="w-full border border-[#14212b]/25 bg-white py-3 px-4 text-xs font-black uppercase tracking-wider hover:bg-[#e8e8e1] transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function OrderConfirmationView({
  orderResult,
  onContinueShopping,
  onViewAccount,
}: {
  orderResult: { order_id: string | number; total_amount: number | string };
  onContinueShopping: () => void;
  onViewAccount: () => void;
}) {
  return (
    <section className="mx-auto max-w-2xl px-4 sm:px-5 py-14 sm:py-20 text-center">
      <div className="size-16 bg-[#e0ee56] text-[#14212b] grid place-items-center mx-auto rounded-full mb-6 shadow-md">
        <Check className="size-8" />
      </div>
      <p className="text-xs font-bold uppercase tracking-[.2em] text-[#9a4e2c]">Order Authenticated</p>
      <h1 className="mt-2 text-3xl sm:text-5xl font-black uppercase tracking-tight">Order Confirmed!</h1>
      <p className="mt-4 text-xs sm:text-sm text-[#14212b]/70">
        Your order has been recorded and submitted for dispatch.
      </p>

      <div className="my-8 border border-[#14212b]/15 bg-[#e8e8e1] p-5 sm:p-6 text-left grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <span className="text-[10px] font-black uppercase text-[#14212b]/50">Order Reference</span>
          <p className="font-mono font-black text-sm mt-1">#{orderResult.order_id}</p>
        </div>
        <div>
          <span className="text-[10px] font-black uppercase text-[#14212b]/50">Total Settled</span>
          <p className="font-black text-sm mt-1">{money(orderResult.total_amount)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
        <button
          onClick={onViewAccount}
          className="w-full sm:w-auto bg-[#14212b] text-[#e0ee56] px-6 py-3.5 text-xs font-black uppercase tracking-wider cursor-pointer hover:bg-[#14212b]/90"
        >
          View in My Account
        </button>
        <button
          onClick={onContinueShopping}
          className="w-full sm:w-auto border border-[#14212b]/25 px-6 py-3.5 text-xs font-black uppercase tracking-wider cursor-pointer hover:bg-[#e8e8e1]"
        >
          Continue Shopping
        </button>
      </div>
    </section>
  );
}

function AccountView({
  settings,
  user,
  mode,
  setMode,
  form,
  setForm,
  onSubmit,
  onLogout,
  loading,
  error,
  sessionNotice,
  orders,
  ordersLoading,
  ordersPagination,
  onOrdersPageChange,
  onRefreshOrders,
  onVerifyOrderPayment,
  verifyPaymentLoadingId,
  referralData,
  referralLoading,
  onRefreshReferrals,
  onNotify,
}: {
  settings: SiteSettings;
  user: Partial<User> | null;
  mode: 'login' | 'register' | 'verify_notice';
  setMode: (m: 'login' | 'register' | 'verify_notice') => void;
  form: { first_name: string; last_name: string; email: string; password: string; referral_code: string };
  setForm: React.Dispatch<React.SetStateAction<{ first_name: string; last_name: string; email: string; password: string; referral_code: string }>>;
  onSubmit: (e: React.FormEvent) => void;
  onLogout: () => void;
  loading: boolean;
  error: string;
  sessionNotice: string;
  orders: Order[];
  ordersLoading: boolean;
  ordersPagination: PaginationMeta;
  onOrdersPageChange: (page: number) => void;
  onRefreshOrders: () => void;
  onVerifyOrderPayment: (orderId: number | string, paymentReference?: string | null) => void;
  verifyPaymentLoadingId: number | string | null;
  referralData: ReferralData | null;
  referralLoading: boolean;
  onRefreshReferrals: () => void;
  onNotify: (msg: string) => void;
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // 30-Second Cooldown Timers
  const [forgotCooldown, setForgotCooldown] = useState(0);
  const [verifyCooldown, setVerifyCooldown] = useState(0);

  // Countdown intervals
  useEffect(() => {
    if (forgotCooldown <= 0) return;
    const timer = setInterval(() => {
      setForgotCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [forgotCooldown]);

  useEffect(() => {
    if (verifyCooldown <= 0) return;
    const timer = setInterval(() => {
      setVerifyCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [verifyCooldown]);

  // Forgot password states
  const [forgotMode, setForgotMode] = useState<'none' | 'email' | 'otp' | 'new_password'>('none');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [localFormError, setLocalFormError] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendNotice, setResendNotice] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);

  // Password criteria for registration
  const regHasMinLength = form.password.length >= 8;
  const regHasUppercase = /[A-Z]/.test(form.password);
  const regHasNumber = /[0-9]/.test(form.password);
  const regHasSpecial = /[\W_]/.test(form.password);
  const regPasswordValid = regHasMinLength && regHasUppercase && regHasNumber && regHasSpecial;
  const regPasswordsMatch = form.password === confirmPassword && confirmPassword.length > 0;

  // Password criteria for password reset
  const resetHasMinLength = resetPassword.length >= 8;
  const resetHasUppercase = /[A-Z]/.test(resetPassword);
  const resetHasNumber = /[0-9]/.test(resetPassword);
  const resetHasSpecial = /[\W_]/.test(resetPassword);
  const resetPasswordValid = resetHasMinLength && resetHasUppercase && resetHasNumber && resetHasSpecial;
  const resetPasswordsMatch = resetPassword === resetConfirmPassword && resetConfirmPassword.length > 0;

  function copyToClipboard(text: string, isLink = false) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      if (isLink) {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      }
      onNotify('Copied to clipboard!');
    }
  }

  function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalFormError('');

    if (!regPasswordValid) {
      setLocalFormError('Password must meet all listed security criteria.');
      return;
    }

    if (form.password !== confirmPassword) {
      setLocalFormError('Passwords do not match. Please recheck.');
      return;
    }

    onSubmit(e);
  }

  // Resend Magic Verification Link with 30s Cooldown
  async function handleResendVerificationLink() {
    if (verifyCooldown > 0 || resendLoading) return;
    setResendLoading(true);
    setResendNotice('');

    try {
      const targetEmail = form.email || forgotEmail;
      const res = await apiRequest('/api/users/resend-verification.php', 'POST', { email: targetEmail });
      setResendNotice(res.message || 'New verification link sent to your email.');
      setVerifyCooldown(30);
      onNotify('Verification link sent! Check your inbox.');
    } catch (err: any) {
      setResendNotice(err.message || 'Unable to resend verification link.');
    } finally {
      setResendLoading(false);
    }
  }

  // Forgot password API calls with 30s Cooldown
  async function handleSendForgotOtp(e: React.FormEvent) {
    e.preventDefault();
    if (forgotCooldown > 0 || forgotLoading) return;

    setForgotError('');
    setForgotLoading(true);

    try {
      const res = await apiRequest('/api/users/forgot-password.php', 'POST', { email: forgotEmail });
      setForgotSuccess(res.message || 'Verification code sent to your email.');
      setForgotCooldown(30);
      setForgotMode('otp');

      // Dual-layer frontend Nodemailer OTP trigger
      if (res.debug_code) {
        fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'reset_otp',
            to: forgotEmail,
            name: res.first_name || 'Customer',
            otp: res.debug_code,
          }),
        }).catch(() => {});
      }
    } catch (err: any) {
      setForgotError(err.message || 'Unable to send password reset code.');
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleVerifyForgotOtp(e: React.FormEvent) {
    e.preventDefault();
    setForgotError('');
    setForgotLoading(true);

    try {
      await apiRequest('/api/users/verify-reset-code.php', 'POST', {
        email: forgotEmail,
        code: forgotOtp.trim(),
      });
      setForgotSuccess('Verification successful. Please enter your new password.');
      setForgotMode('new_password');
    } catch (err: any) {
      setForgotError(err.message || 'Invalid or expired verification code.');
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleResetPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setForgotError('');

    if (!resetPasswordValid) {
      setForgotError('New password must satisfy all 4 criteria.');
      return;
    }

    if (!resetPasswordsMatch) {
      setForgotError('New passwords do not match.');
      return;
    }

    setForgotLoading(true);

    try {
      const res = await apiRequest('/api/users/reset-password.php', 'POST', {
        email: forgotEmail,
        code: forgotOtp.trim(),
        new_password: resetPassword,
      });

      // Dual-layer frontend Nodemailer password changed trigger
      fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'password_changed',
          to: forgotEmail,
          name: res.first_name || 'Customer',
          time: new Date().toLocaleString(),
        }),
      }).catch(() => {});

      onNotify(res.message || 'Password updated successfully! Please sign in.');
      setForgotMode('none');
      setMode('login');
      setForm((prev) => ({ ...prev, email: forgotEmail, password: '' }));
      setForgotEmail('');
      setForgotOtp('');
      setResetPassword('');
      setResetConfirmPassword('');
      setForgotSuccess('');
    } catch (err: any) {
      setForgotError(err.message || 'Failed to update password.');
    } finally {
      setForgotLoading(false);
    }
  }

  if (user) {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://shopit-users.vercel.app';
    const refCode = referralData?.referral_code || user.referral_code || '';
    const refLink = refCode ? `${origin}/?ref=${refCode}` : '';

    return (
      <section className="mx-auto max-w-[1440px] px-3 sm:px-5 py-8 md:py-14 space-y-10">
        <div className="flex flex-col justify-between gap-5 border-b border-[#14212b]/15 pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a4e2c]">Account & Rewards Hub</p>
            <h1 className="mt-1 text-3xl sm:text-5xl font-black uppercase tracking-tight">
              Welcome, {user.first_name || 'Customer'}.
            </h1>
          </div>
          <button
            onClick={onLogout}
            className="self-start md:self-auto inline-flex items-center gap-2 border border-[#9a4e2c]/30 px-4 py-2 text-xs font-black uppercase tracking-wider text-[#9a4e2c] hover:bg-[#9a4e2c] hover:text-[#f5f5f1] cursor-pointer transition-colors"
          >
            <LogOut className="size-3.5" /> Sign Out
          </button>
        </div>

        {/* Profile + Referral Sharing Card */}
        <div className="grid gap-6 lg:grid-cols-[.6fr_1.4fr]">
          {/* User Profile Card */}
          <div className="border border-[#14212b]/15 bg-[#e8e8e1] p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#9a4e2c]">Wholesale Profile</p>
              <h2 className="mt-3 text-xl sm:text-2xl font-black">{user.first_name} {user.last_name}</h2>
              <p className="mt-1 text-xs text-[#14212b]/60 font-mono">{user.email}</p>
              <div className="mt-6 pt-6 border-t border-[#14212b]/15 text-xs text-[#14212b]/60 space-y-1.5">
                <p><strong className="text-[#14212b]">Account ID:</strong> #{user.user_id}</p>
                <p><strong className="text-[#14212b]">Membership:</strong> Active Trade Customer</p>
                <p><strong className="text-[#14212b]">Currency:</strong> {settings.currency_code} ({settings.currency_symbol})</p>
              </div>
            </div>
          </div>

          {/* Referral Program Card */}
          <div className="border border-[#14212b] bg-[#14212b] text-[#f5f5f1] p-5 sm:p-7 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f5f5f1]/15 pb-4">
              <div className="flex items-center gap-2">
                <Gift className="size-5 text-[#e0ee56]" />
                <h3 className="font-black uppercase tracking-tight text-lg sm:text-xl text-[#e0ee56]">
                  Invite Friends & Earn 5% Off
                </h3>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-wider bg-[#e0ee56] text-[#14212b] px-2 py-0.5 font-bold">
                Unlimited Referrals
              </span>
            </div>

            <p className="mt-4 text-xs sm:text-sm text-[#f5f5f1]/80 leading-relaxed">
              Share your personal referral code or link. When friends join {settings.company_name}, you earn a <strong>5% OFF</strong> coupon!
              <span className="block mt-1 text-[11px] text-[#e0ee56]/90 font-medium">
                * Note: All coupons require a minimum checkout of 3 products.
              </span>
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Code Box */}
              <div className="bg-[#1f3342] p-3.5 border border-[#f5f5f1]/15">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#f5f5f1]/50 block mb-1">
                  Your Referral Code
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-black text-base text-[#e0ee56]">
                    {refCode || 'GENERATING...'}
                  </span>
                  <button
                    onClick={() => copyToClipboard(refCode)}
                    disabled={!refCode}
                    className="inline-flex items-center gap-1 bg-[#e0ee56] text-[#14212b] px-2.5 py-1 text-[11px] font-black uppercase hover:bg-white transition-colors cursor-pointer"
                  >
                    {copiedCode ? <CheckCheck className="size-3" /> : <Copy className="size-3" />}
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Link Box */}
              <div className="bg-[#1f3342] p-3.5 border border-[#f5f5f1]/15">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#f5f5f1]/50 block mb-1">
                  Your Direct Invite Link
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#e0ee56] truncate max-w-[180px] sm:max-w-[200px]">
                    {refLink || 'GENERATING...'}
                  </span>
                  <button
                    onClick={() => copyToClipboard(refLink, true)}
                    disabled={!refLink}
                    className="inline-flex items-center gap-1 bg-[#e0ee56] text-[#14212b] px-2.5 py-1 text-[11px] font-black uppercase hover:bg-white transition-colors cursor-pointer shrink-0"
                  >
                    {copiedLink ? <CheckCheck className="size-3" /> : <Share2 className="size-3" />}
                    <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Coupons Hub */}
        <div className="border border-[#14212b]/15 bg-[#e8e8e1] p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#14212b]/15 pb-4 mb-6">
            <div className="flex items-center gap-2">
              <Ticket className="size-5 text-[#9a4e2c]" />
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">
                My Rewards & Coupons ({referralData?.coupons?.length || 0})
              </h2>
            </div>
            <p className="text-xs text-[#14212b]/60">
              Coupons apply automatically or can be copied to checkout.
            </p>
          </div>

          {referralLoading && !referralData ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="p-4 bg-[#f5f5f1] border border-[#14212b]/10 space-y-2">
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="h-4 w-36" />
                </div>
              ))}
            </div>
          ) : !referralData?.coupons || referralData.coupons.length === 0 ? (
            <div className="bg-[#f5f5f1] p-8 text-center border border-dashed border-[#14212b]/20">
              <Ticket className="size-8 mx-auto text-[#14212b]/30 mb-2" />
              <p className="text-xs font-bold text-[#14212b]/70">No active coupons available yet.</p>
              <p className="text-[11px] text-[#14212b]/50 mt-1">
                Share your referral code above to earn 5% discount coupons on every successful friend signup!
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {referralData.coupons.map((cp) => {
                const expiryInfo = formatCouponExpiry(cp.expires_at, cp.is_used, cp.is_expired);
                const isUsable = Number(cp.is_used) === 0 && !cp.is_expired;

                return (
                  <div
                    key={cp.coupon_id}
                    className={'p-4 border transition-all ' + (isUsable ? 'border-[#14212b] bg-[#f5f5f1] shadow-md' : 'border-[#14212b]/10 bg-[#f5f5f1]/50 opacity-60')}
                  >
                    <div className="flex items-center justify-between">
                      <span className={'px-2 py-0.5 text-[10px] font-black uppercase font-mono ' + (isUsable ? 'bg-[#9a4e2c] text-[#f5f5f1]' : 'bg-[#14212b]/20 text-[#14212b]/60')}>
                        {cp.discount_percent}% OFF
                      </span>
                      <span className={'text-[10px] font-bold ' + (expiryInfo.urgent ? 'text-red-600 animate-pulse' : 'text-[#14212b]/60')}>
                        {expiryInfo.text}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border border-dashed border-[#14212b]/20 bg-white p-2">
                      <span className="font-mono font-black text-sm text-[#14212b]">{cp.code}</span>
                      {isUsable && (
                        <button
                          onClick={() => copyToClipboard(cp.code)}
                          className="text-[10px] font-bold text-[#9a4e2c] hover:underline cursor-pointer uppercase"
                        >
                          Copy
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Referred Users + Order History */}
        <div className="grid gap-8 lg:grid-cols-[.9fr_1.1fr]">
          {/* Referred List */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight flex items-center gap-2">
                <Users2 className="size-5 text-[#9a4e2c]" /> My Referrals ({referralData?.referrals_count || 0})
              </h2>
            </div>

            <div className="overflow-x-auto border border-[#14212b]/15 bg-[#f5f5f1]">
              <table className="w-full min-w-[360px] text-left text-xs">
                <thead className="bg-[#e8e8e1] text-[10px] font-black uppercase tracking-[.14em] text-[#14212b]/60 border-b border-[#14212b]/15">
                  <tr>
                    <th className="p-3">Friend / Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Date Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#14212b]/10">
                  {referralLoading && !referralData ? (
                    <>
                      {[1, 2].map((i) => (
                        <tr key={i}>
                          <td className="p-3"><Skeleton className="h-4 w-20" /></td>
                          <td className="p-3"><Skeleton className="h-4 w-28" /></td>
                          <td className="p-3"><Skeleton className="h-4 w-16" /></td>
                        </tr>
                      ))}
                    </>
                  ) : !referralData?.referrals || referralData.referrals.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="p-6 text-center text-xs text-[#14212b]/50">
                        No friends have signed up with your link yet. Share your code above!
                      </td>
                    </tr>
                  ) : (
                    referralData.referrals.map((ref, idx) => (
                      <tr key={idx} className="hover:bg-[#e8e8e1]/40">
                        <td className="p-3 font-bold">{ref.name}</td>
                        <td className="p-3 font-mono text-[#14212b]/70">{ref.masked_email}</td>
                        <td className="p-3 text-[#14212b]/60">{ref.joined_date}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Orders History List */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">My Order History</h2>
              <button
                onClick={onRefreshOrders}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-[#9a4e2c] hover:underline cursor-pointer"
              >
                <RefreshCw className={'size-3 ' + (ordersLoading ? 'animate-spin' : '')} /> Refresh
              </button>
            </div>

            <div className="overflow-x-auto border border-[#14212b]/15 bg-[#f5f5f1]">
              <table className="w-full min-w-[360px] text-left text-xs">
                <thead className="bg-[#e8e8e1] text-[10px] font-black uppercase tracking-[.14em] text-[#14212b]/60 border-b border-[#14212b]/15">
                  <tr>
                    <th className="p-3">Order ID</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Total (₦)</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#14212b]/10">
                  {ordersLoading ? (
                    <>
                      {[1, 2, 3].map((i) => (
                        <tr key={i}>
                          <td className="p-3"><Skeleton className="h-4 w-12" /></td>
                          <td className="p-3"><Skeleton className="h-4 w-20" /></td>
                          <td className="p-3"><Skeleton className="h-4 w-16" /></td>
                          <td className="p-3"><Skeleton className="h-5 w-16" /></td>
                          <td className="p-3 text-right"><Skeleton className="h-4 w-10 ml-auto" /></td>
                        </tr>
                      ))}
                    </>
                  ) : orders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-xs text-[#14212b]/50">No orders placed yet.</td>
                    </tr>
                  ) : (
                    orders.map((o) => {
                      const isExpanded = Number(expandedOrderId) === Number(o.order_id);
                      const statusText = o.order_status || 'Processing';
                      let badgeStyle = 'bg-[#dbeafe] text-[#1e40af]';
                      if (statusText === 'Awaiting Payment') {
                        badgeStyle = 'bg-[#fed7aa] text-[#9a3412]';
                      } else if (statusText === 'Delivered') {
                        badgeStyle = 'bg-[#d1fae5] text-[#065f46]';
                      } else if (statusText === 'Shipped') {
                        badgeStyle = 'bg-[#e0e7ff] text-[#3730a3]';
                      } else if (statusText === 'Cancelled') {
                        badgeStyle = 'bg-[#fee2e2] text-[#991b1b]';
                      } else if (statusText === 'Pending') {
                        badgeStyle = 'bg-[#fef3c7] text-[#92400e]';
                      }
                      const isVerifyingThis =
                        verifyPaymentLoadingId !== null && Number(verifyPaymentLoadingId) === Number(o.order_id);

                      return (
                        <React.Fragment key={o.order_id}>
                          <tr
                            onClick={() => setExpandedOrderId(isExpanded ? null : Number(o.order_id))}
                            className="hover:bg-[#e8e8e1]/60 cursor-pointer transition-colors"
                          >
                            <td className="p-3 font-black">#{o.order_id}</td>
                            <td className="p-3 text-[#14212b]/60 whitespace-nowrap">
                              {o.order_date ? o.order_date.split(' ')[0] : 'Recent'}
                            </td>
                            <td className="p-3 font-black">{money(o.total_amount)}</td>
                            <td className="p-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`inline-block px-2 py-0.5 text-[9px] font-black uppercase rounded-xs ${badgeStyle}`}>
                                  {statusText}
                                </span>
                                {statusText === 'Awaiting Payment' && (
                                  <button
                                    type="button"
                                    disabled={isVerifyingThis}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onVerifyOrderPayment(o.order_id, o.payment_reference);
                                    }}
                                    className="inline-flex items-center gap-1 bg-emerald-700 text-white px-2 py-0.5 text-[9px] font-black uppercase tracking-wider hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                                  >
                                    {isVerifyingThis ? 'Verifying...' : 'Verify Payment'}
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="p-3 text-right text-[#9a4e2c] font-bold text-[11px]">
                              {isExpanded ? 'Hide ▲' : 'View ▼'}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-[#e8e8e1]/40">
                              <td colSpan={5} className="p-4 border-t border-b border-[#14212b]/10">
                                <div className="space-y-2">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#9a4e2c]">
                                    Items in Order #{o.order_id}:
                                  </p>
                                  {o.items && o.items.length > 0 ? (
                                    <div className="divide-y divide-[#14212b]/10 border border-[#14212b]/10 bg-white">
                                      {o.items.map((item, idx) => (
                                        <div key={idx} className="flex items-center justify-between p-2.5 text-xs">
                                          <span className="font-bold text-[#14212b] truncate max-w-[200px]">
                                            {item.product_name}
                                          </span>
                                          <div className="flex items-center gap-3 font-mono text-[11px]">
                                            <span className="text-[#14212b]/60">Qty: {item.quantity}</span>
                                            <span className="font-bold text-[#9a4e2c]">{money(item.unit_price)}</span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-[#14212b]/60">Standard wholesale items.</p>
                                  )}
                                  {o.shipping_address && (
                                    <p className="text-[11px] text-[#14212b]/70 pt-1">
                                      <strong>Delivery Address:</strong> {o.shipping_address}
                                    </p>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <PaginationControls
              pagination={ordersPagination}
              onPageChange={onOrdersPageChange}
              loading={ordersLoading}
              label="orders"
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-md px-4 sm:px-5 py-12 sm:py-20">
      <div className="text-center mb-8">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a4e2c]">Welcome to {settings.company_name}</p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-black uppercase tracking-tight">
          {mode === 'verify_notice' ? 'Activate Account' : forgotMode !== 'none' ? 'Account Recovery' : 'Account Access'}
        </h1>
      </div>

      <div className="border border-[#14212b]/20 bg-[#e8e8e1] p-6 sm:p-8 shadow-xl">
        {mode !== 'verify_notice' && forgotMode === 'none' && (
          <div className="flex border-b border-[#14212b]/15 mb-6">
            <button
              onClick={() => { setMode('login'); setLocalFormError(''); }}
              className={'flex-1 pb-3 text-xs font-black uppercase tracking-wider cursor-pointer transition-colors ' + (mode === 'login' ? 'border-b-2 border-[#9a4e2c] text-[#14212b]' : 'text-[#14212b]/40 hover:text-[#14212b]')}
            >
              Sign In
            </button>
            <button
              onClick={() => { setMode('register'); setLocalFormError(''); }}
              className={'flex-1 pb-3 text-xs font-black uppercase tracking-wider cursor-pointer transition-colors ' + (mode === 'register' ? 'border-b-2 border-[#9a4e2c] text-[#14212b]' : 'text-[#14212b]/40 hover:text-[#14212b]')}
            >
              Create Account
            </button>
          </div>
        )}

        {sessionNotice && mode === 'login' && forgotMode === 'none' && (
          <div className="mb-6 flex items-start gap-2 bg-amber-50 border border-amber-400/50 p-3 text-xs text-amber-900">
            <AlertCircle className="size-4 shrink-0 mt-0.5 text-amber-700" />
            <p>{sessionNotice}</p>
          </div>
        )}

        {(error || localFormError) && mode !== 'verify_notice' && forgotMode === 'none' && (
          <div className="mb-6 flex items-start gap-2 bg-[#fee2e2] border border-[#991b1b]/20 p-3 text-xs text-[#991b1b]">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <p>{localFormError || error}</p>
          </div>
        )}

        {forgotError && forgotMode !== 'none' && (
          <div className="mb-6 flex items-start gap-2 bg-[#fee2e2] border border-[#991b1b]/20 p-3 text-xs text-[#991b1b]">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <p>{forgotError}</p>
          </div>
        )}

        {forgotSuccess && forgotMode !== 'none' && (
          <div className="mb-6 flex items-start gap-2 bg-emerald-50 border border-emerald-600/20 p-3 text-xs text-emerald-800">
            <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-emerald-600" />
            <p>{forgotSuccess}</p>
          </div>
        )}

        {/* --- 1. VERIFICATION LINK NOTICE VIEW --- */}
        {mode === 'verify_notice' && (
          <div className="flex flex-col items-center text-center gap-4 py-2">
            <div className="size-14 rounded-full bg-[#14212b] grid place-items-center text-[#e0ee56] shadow-lg mb-1">
              <Mail className="size-7" />
            </div>

            <div>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#14212b]">
                Verification Link Sent!
              </h2>
              <p className="mt-1 text-xs text-[#14212b]/70 max-w-xs mx-auto leading-relaxed">
                We've sent a verification link to:
              </p>
              <div className="mt-2 bg-[#f5f5f1] border border-[#14212b]/20 px-3 py-2 text-xs font-mono font-bold text-[#14212b]">
                {form.email}
              </div>
            </div>

            <div className="bg-[#f5f5f1] border border-[#14212b]/15 p-4 text-left text-xs text-[#14212b]/80 space-y-1.5 w-full">
              <p className="font-bold text-[#14212b]">
                How it works:
              </p>
              <p>1. Open the email in your inbox from <strong>{settings.company_name} Commerce</strong>.</p>
              <p>2. Click the <strong>"Verify & Activate Account"</strong> button.</p>
              <p>3. You will be automatically authenticated and loggedin to your dashboard.</p>
            </div>

            {resendNotice && (
              <div className="w-full text-xs font-bold p-3 bg-emerald-50 border border-emerald-600/20 text-emerald-800 text-center">
                {resendNotice}
              </div>
            )}

            <div className="flex flex-col gap-2 w-full mt-2">
              <button
                type="button"
                onClick={handleResendVerificationLink}
                disabled={verifyCooldown > 0 || resendLoading}
                className="w-full flex items-center justify-center gap-2 bg-[#14212b] py-3.5 text-xs font-black uppercase tracking-wider text-[#e0ee56] hover:bg-[#14212b]/90 disabled:opacity-50 cursor-pointer shadow-md transition-all"
              >
                {resendLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Sending Link...</span>
                  </>
                ) : verifyCooldown > 0 ? (
                  <span>Resend link in {verifyCooldown}s</span>
                ) : (
                  <>
                    <RefreshCw className="size-3.5" />
                    <span>Resend Verification Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => { setMode('login'); setResendNotice(''); }}
                className="w-full py-2.5 text-xs font-bold text-[#14212b]/70 hover:text-[#14212b] cursor-pointer"
              >
                Back to Sign In
              </button>
            </div>
          </div>
        )}

        {/* --- 2. SIGN IN & REGISTRATION FORMS --- */}
        {mode !== 'verify_notice' && forgotMode === 'none' && (
          <form onSubmit={mode === 'register' ? handleRegisterSubmit : onSubmit} className="flex flex-col gap-4">
            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">First Name</label>
                  <input
                    required
                    value={form.first_name}
                    onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                    placeholder="First name"
                    className="w-full border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-2 text-xs outline-none focus:border-[#9a4e2c]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">Last Name</label>
                  <input
                    required
                    value={form.last_name}
                    onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                    placeholder="Last name"
                    className="w-full border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-2 text-xs outline-none focus:border-[#9a4e2c]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="yourname@gmail.com"
                className="w-full border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-2 text-xs outline-none focus:border-[#9a4e2c]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70">Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(form.email);
                      setForgotError('');
                      setForgotSuccess('');
                      setForgotMode('email');
                    }}
                    className="text-[11px] font-bold text-[#9a4e2c] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-2 pr-10 text-xs outline-none focus:border-[#9a4e2c]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#14212b]/60 hover:text-[#14212b]"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {/* Password Criteria Checklist (on Register) */}
            {mode === 'register' && (
              <div className="bg-[#f5f5f1] border border-[#14212b]/15 p-3 text-xs flex flex-col gap-1.5">
                <p className="font-bold text-[10px] uppercase tracking-wider text-[#14212b]/70">Password Requirements</p>
                <div className="flex items-center gap-2">
                  {regHasMinLength ? <Check className="size-3.5 text-emerald-600 font-black" /> : <X className="size-3.5 text-red-500" />}
                  <span className={regHasMinLength ? 'text-emerald-700 font-semibold' : 'text-[#14212b]/60'}>Minimum 8 characters</span>
                </div>
                <div className="flex items-center gap-2">
                  {regHasUppercase ? <Check className="size-3.5 text-emerald-600 font-black" /> : <X className="size-3.5 text-red-500" />}
                  <span className={regHasUppercase ? 'text-emerald-700 font-semibold' : 'text-[#14212b]/60'}>At least one uppercase letter</span>
                </div>
                <div className="flex items-center gap-2">
                  {regHasNumber ? <Check className="size-3.5 text-emerald-600 font-black" /> : <X className="size-3.5 text-red-500" />}
                  <span className={regHasNumber ? 'text-emerald-700 font-semibold' : 'text-[#14212b]/60'}>At least one number</span>
                </div>
                <div className="flex items-center gap-2">
                  {regHasSpecial ? <Check className="size-3.5 text-emerald-600 font-black" /> : <X className="size-3.5 text-red-500" />}
                  <span className={regHasSpecial ? 'text-emerald-700 font-semibold' : 'text-[#14212b]/60'}>At least one special character</span>
                </div>
              </div>
            )}

            {/* Confirm Password (on Register) */}
            {mode === 'register' && (
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">Confirm Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-2 pr-10 text-xs outline-none focus:border-[#9a4e2c]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#14212b]/60 hover:text-[#14212b]"
                  >
                    {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                    {regPasswordsMatch ? (
                      <>
                        <Check className="size-3.5 text-emerald-600" />
                        <span className="text-emerald-700 font-medium text-[11px]">Passwords match</span>
                      </>
                    ) : (
                      <>
                        <X className="size-3.5 text-red-500" />
                        <span className="text-red-600 font-medium text-[11px]">Passwords do not match</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {mode === 'register' && (
              <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-3">
                <label className="block text-[10px] font-black uppercase tracking-wider text-[#9a4e2c] mb-1 flex items-center gap-1.5">
                  <Gift className="size-3 text-[#9a4e2c]" /> Referral Code (Optional)
                </label>
                <input
                  type="text"
                  value={form.referral_code}
                  onChange={(e) => setForm({ ...form, referral_code: e.target.value.toUpperCase() })}
                  placeholder="e.g. SHOP-A1B2C3"
                  className="w-full border border-[#14212b]/20 bg-white px-3 py-2 text-xs font-mono font-bold outline-none focus:border-[#9a4e2c]"
                />
                <p className="mt-1 text-[10px] text-[#14212b]/60">
                  Entering a referral code grants you a <strong>20% discount coupon</strong> for your first order with 3+ items!
                </p>
              </div>
            )}

            <button
              disabled={loading}
              className="mt-2 flex items-center justify-center gap-2 bg-[#14212b] py-3.5 text-xs font-black uppercase tracking-[.15em] text-[#e0ee56] disabled:opacity-50 cursor-pointer hover:bg-[#14212b]/90 transition-all shadow-md"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{mode === 'register' ? 'Creating Account...' : 'Signing In...'}</span>
                </>
              ) : mode === 'register' ? (
                'Create Account'
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        )}

        {/* --- 3. FORGOT PASSWORD STEP 1: ENTER EMAIL --- */}
        {forgotMode === 'email' && (
          <form onSubmit={handleSendForgotOtp} className="flex flex-col gap-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">
                Enter Your Registered Email
              </label>
              <input
                type="email"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="w-full border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-2.5 text-xs outline-none focus:border-[#9a4e2c]"
              />
              <p className="mt-1.5 text-[11px] text-[#14212b]/60">
                We'll dispatch a 6-digit verification code to reset your account password.
              </p>
            </div>

            <button
              type="submit"
              disabled={forgotCooldown > 0 || forgotLoading}
              className="mt-2 flex items-center justify-center gap-2 bg-[#14212b] py-3 text-xs font-black uppercase tracking-wider text-[#e0ee56] hover:bg-[#14212b]/90 cursor-pointer shadow-md disabled:opacity-50"
            >
              {forgotLoading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Sending Code...</span>
                </>
              ) : forgotCooldown > 0 ? (
                <span>Resend in {forgotCooldown}s</span>
              ) : (
                <>
                  <KeyRound className="size-4" />
                  <span>Send Verification Code</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setForgotMode('none')}
              className="mt-1 flex items-center justify-center gap-1.5 text-xs font-bold text-[#14212b]/70 hover:text-[#14212b] cursor-pointer"
            >
              <ArrowLeft className="size-3.5" /> Back to Sign In
            </button>
          </form>
        )}

        {/* --- 4. FORGOT PASSWORD STEP 2: ENTER OTP --- */}
        {forgotMode === 'otp' && (
          <form onSubmit={handleVerifyForgotOtp} className="flex flex-col gap-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">
                6-Digit Verification Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={forgotOtp}
                onChange={(e) => setForgotOtp(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="123456"
                className="w-full border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-3 text-center text-lg font-mono font-bold tracking-[0.25em] outline-none focus:border-[#9a4e2c]"
              />
              <p className="mt-1.5 text-[11px] text-[#14212b]/60">
                Enter the 6-digit code sent to <strong>{forgotEmail}</strong>.
              </p>
            </div>

            <button
              type="submit"
              disabled={forgotLoading}
              className="mt-2 flex items-center justify-center gap-2 bg-[#14212b] py-3 text-xs font-black uppercase tracking-wider text-[#e0ee56] hover:bg-[#14212b]/90 cursor-pointer shadow-md disabled:opacity-50"
            >
              {forgotLoading ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
              <span>{forgotLoading ? 'Verifying Code...' : 'Verify Code'}</span>
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={handleSendForgotOtp}
                disabled={forgotCooldown > 0 || forgotLoading}
                className="font-bold text-[#9a4e2c] hover:underline disabled:opacity-50 cursor-pointer"
              >
                {forgotCooldown > 0 ? `Resend code in ${forgotCooldown}s` : 'Resend Code'}
              </button>

              <button
                type="button"
                onClick={() => setForgotMode('email')}
                className="flex items-center gap-1 font-bold text-[#14212b]/70 hover:text-[#14212b] cursor-pointer"
              >
                <ArrowLeft className="size-3.5" /> Change Email
              </button>
            </div>
          </form>
        )}

        {/* --- 5. FORGOT PASSWORD STEP 3: SET NEW PASSWORD --- */}
        {forgotMode === 'new_password' && (
          <form onSubmit={handleResetPasswordSubmit} className="flex flex-col gap-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-2 pr-10 text-xs outline-none focus:border-[#9a4e2c]"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword(!showResetPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#14212b]/60 hover:text-[#14212b]"
                >
                  {showResetPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {/* Password Criteria Checklist */}
            <div className="bg-[#f5f5f1] border border-[#14212b]/15 p-3 text-xs flex flex-col gap-1.5">
              <p className="font-bold text-[10px] uppercase tracking-wider text-[#14212b]/70">Password Requirements</p>
              <div className="flex items-center gap-2">
                {resetHasMinLength ? <Check className="size-3.5 text-emerald-600 font-black" /> : <X className="size-3.5 text-red-500" />}
                <span className={resetHasMinLength ? 'text-emerald-700 font-semibold' : 'text-[#14212b]/60'}>Minimum 8 characters</span>
              </div>
              <div className="flex items-center gap-2">
                {resetHasUppercase ? <Check className="size-3.5 text-emerald-600 font-black" /> : <X className="size-3.5 text-red-500" />}
                <span className={resetHasUppercase ? 'text-emerald-700 font-semibold' : 'text-[#14212b]/60'}>At least one uppercase letter</span>
              </div>
              <div className="flex items-center gap-2">
                {resetHasNumber ? <Check className="size-3.5 text-emerald-600 font-black" /> : <X className="size-3.5 text-red-500" />}
                <span className={resetHasNumber ? 'text-emerald-700 font-semibold' : 'text-[#14212b]/60'}>At least one number</span>
              </div>
              <div className="flex items-center gap-2">
                {resetHasSpecial ? <Check className="size-3.5 text-emerald-600 font-black" /> : <X className="size-3.5 text-red-500" />}
                <span className={resetHasSpecial ? 'text-emerald-700 font-semibold' : 'text-[#14212b]/60'}>At least one special character</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-[#14212b]/70 mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showResetConfirmPassword ? 'text' : 'password'}
                  required
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-2 pr-10 text-xs outline-none focus:border-[#9a4e2c]"
                />
                <button
                  type="button"
                  onClick={() => setShowResetConfirmPassword(!showResetConfirmPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#14212b]/60 hover:text-[#14212b]"
                >
                  {showResetConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {resetConfirmPassword.length > 0 && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                  {resetPasswordsMatch ? (
                    <>
                      <Check className="size-3.5 text-emerald-600" />
                      <span className="text-emerald-700 font-medium text-[11px]">Passwords match</span>
                    </>
                  ) : (
                    <>
                      <X className="size-3.5 text-red-500" />
                      <span className="text-red-600 font-medium text-[11px]">Passwords do not match</span>
                    </>
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={forgotLoading}
              className="mt-2 flex items-center justify-center gap-2 bg-[#14212b] py-3 text-xs font-black uppercase tracking-wider text-[#e0ee56] hover:bg-[#14212b]/90 cursor-pointer shadow-md disabled:opacity-50"
            >
              {forgotLoading ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              <span>{forgotLoading ? 'Updating Password...' : 'Reset & Save Password'}</span>
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function AboutView({
  settings,
  stats,
  onBrowseProducts,
  onBrowseCategories,
}: {
  settings: SiteSettings;
  stats: PlatformStats | null;
  onBrowseProducts: () => void;
  onBrowseCategories: () => void;
}) {
  return (
    <div className="flex flex-col gap-16 py-8">
      {/* About hero */}
      <section className="relative overflow-hidden bg-[#14212b] px-4 sm:px-6 py-16 sm:py-24 text-[#f5f5f1]">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-4 inline-flex items-center gap-2 border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#e0ee56]">
            <span>About {settings.company_name}</span>
          </div>

          <h1 className="max-w-4xl text-[clamp(2.5rem,6vw,5.5rem)] font-black uppercase leading-[.9] tracking-[-0.07em]">
            Direct Commerce.<br />
            <span className="text-[#e0ee56]">Pure Transparency.</span>
          </h1>

          <p className="mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-white/75">
            {settings.company_name} is Nigeria's direct-to-consumer and business-to-business commerce hub, established to eliminate opaque middlemen markups and deliver genuine quality products across the country at honest {settings.currency_code} ({settings.currency_symbol}) prices.
          </p>

          <div className="mt-10 flex flex-wrap gap-4">
            <button
              onClick={onBrowseProducts}
              className="flex items-center gap-3 bg-[#e0ee56] text-[#14212b] px-6 py-4 text-xs font-black uppercase tracking-[0.15em] hover:bg-[#d4e24a] cursor-pointer shadow-xl transition-transform hover:scale-[1.02]"
            >
              Explore Catalog <ArrowRight className="size-4" />
            </button>
            <button
              onClick={onBrowseCategories}
              className="border border-white/30 text-white px-6 py-4 text-xs font-black uppercase tracking-[0.15em] hover:bg-white/10 cursor-pointer"
            >
              View All Categories
            </button>
          </div>
        </div>
      </section>

      {/* Mission and story */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a4e2c]">Our Purpose</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-black uppercase tracking-[-0.05em] text-[#14212b]">
              Bridging the gap between manufacturers and Nigerian buyers
            </h2>
            <p className="mt-6 text-sm sm:text-base leading-relaxed text-[#14212b]/80">
              Founded with the belief that purchasing essential provisions, office stationery, industrial tools, solar equipment, and electronics should be seamless and dependable, {settings.company_name} eliminates counterfeit risks by working directly with accredited manufacturers and primary distributors.
            </p>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#14212b]/80">
              Whether you are an individual stocking up household food stuff, an enterprise equipping a corporate office, or an artisan sourcing precision equipment, {settings.company_name} guarantees verified stock and same-day handling.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="border border-[#14212b]/15 bg-[#e8e8e1] p-6 text-center sm:text-left">
              <p className="text-3xl sm:text-4xl font-black text-[#9a4e2c]">{stats ? stats.orders_delivered : 0}</p>
              <p className="mt-1 text-xs font-black uppercase tracking-wider text-[#14212b]">Orders Delivered</p>
              <p className="mt-2 text-[11px] text-[#14212b]/60">Live fulfilled orders recorded in system database.</p>
            </div>
            <div className="border border-[#14212b]/15 bg-[#e8e8e1] p-6 text-center sm:text-left">
              <p className="text-3xl sm:text-4xl font-black text-[#14212b]">{stats ? stats.total_products : 0}</p>
              <p className="mt-1 text-xs font-black uppercase tracking-wider text-[#14212b]">Verified Products</p>
              <p className="mt-2 text-[11px] text-[#14212b]/60">Active SKUs available for immediate dispatch.</p>
            </div>
            <div className="border border-[#14212b]/15 bg-[#e8e8e1] p-6 text-center sm:text-left">
              <p className="text-3xl sm:text-4xl font-black text-[#14212b]">{stats ? stats.total_categories : 0}</p>
              <p className="mt-1 text-xs font-black uppercase tracking-wider text-[#14212b]">Product Categories</p>
              <p className="mt-2 text-[11px] text-[#14212b]/60">From food staples and groceries to solar &amp; machinery.</p>
            </div>
            <div className="border border-[#14212b]/15 bg-[#e8e8e1] p-6 text-center sm:text-left">
              <p className="text-3xl sm:text-4xl font-black text-[#9a4e2c]">{stats ? stats.total_subscribers : 0}</p>
              <p className="mt-1 text-xs font-black uppercase tracking-wider text-[#14212b]">Trade Subscribers</p>
              <p className="mt-2 text-[11px] text-[#14212b]/60">Active buyers receiving trade alerts.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Core guarantees */}
      <section className="border-y border-[#14212b]/15 bg-[#e8e8e1] py-16 px-4 sm:px-6">
        <div className="mx-auto max-w-[1440px]">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a4e2c]">Our Core Pillars</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-black uppercase tracking-[-0.05em] text-[#14212b]">
              Why Customers Choose {settings.company_name}
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-6 space-y-3">
              <div className="grid size-10 place-items-center bg-[#14212b] text-[#e0ee56]">
                <ShieldCheck className="size-5" />
              </div>
              <h3 className="text-base font-black uppercase tracking-tight">Direct Authenticity</h3>
              <p className="text-xs text-[#14212b]/70 leading-relaxed">
                Direct procurement from verified brand distributors protects your purchases from substandard alternatives.
              </p>
            </div>

            <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-6 space-y-3">
              <div className="grid size-10 place-items-center bg-[#14212b] text-[#e0ee56]">
                <Truck className="size-5" />
              </div>
              <h3 className="text-base font-black uppercase tracking-tight">Express Fulfillment</h3>
              <p className="text-xs text-[#14212b]/70 leading-relaxed">
                Orders dispatched swiftly with real-time tracking, secure protective packaging, and delivery guarantees.
              </p>
            </div>

            <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-6 space-y-3">
              <div className="grid size-10 place-items-center bg-[#14212b] text-[#e0ee56]">
                <Zap className="size-5" />
              </div>
              <h3 className="text-base font-black uppercase tracking-tight">Wholesale &amp; Retail</h3>
              <p className="text-xs text-[#14212b]/70 leading-relaxed">
                Whether you order 1 piece or 50 cartons, you benefit from transparent volume rates and instant checkouts.
              </p>
            </div>

            <div className="border border-[#14212b]/15 bg-[#f5f5f1] p-6 space-y-3">
              <div className="grid size-10 place-items-center bg-[#14212b] text-[#e0ee56]">
                <Building2 className="size-5" />
              </div>
              <h3 className="text-base font-black uppercase tracking-tight">Corporate Services</h3>
              <p className="text-xs text-[#14212b]/70 leading-relaxed">
                Official invoices, bulk procurement support, and tailored trade terms for businesses and institutions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Company information and contact */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 pb-8">
        <div className="border border-[#14212b]/20 bg-[#14212b] text-[#f5f5f1] p-8 sm:p-12">
          <div className="grid gap-8 lg:grid-cols-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#e0ee56]">Corporate HQ</p>
              <h3 className="mt-1 text-xl font-black text-white uppercase">{settings.company_name}</h3>
              <p className="mt-3 text-xs text-white/70 leading-relaxed">
                {settings.rc_number ? `Registered under ${settings.rc_number}.` : ''}
                {settings.rc_number && settings.office_address ? <br /> : null}
                {settings.office_address}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#e0ee56]">Operating Hours</p>
              <h3 className="mt-1 text-xl font-black text-white uppercase">Monday – Saturday</h3>
              <p className="mt-3 text-xs text-white/70 leading-relaxed">
                Order Processing: 8:00 AM – 6:00 PM WAT<br />
                {settings.primary_email ? `Customer Support: 24/7 via ${settings.primary_email}` : ''}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#e0ee56]">Ready to Shop?</p>
              <h3 className="mt-1 text-xl font-black text-white uppercase">Start Order Now</h3>
              <button
                onClick={onBrowseProducts}
                className="mt-4 inline-flex items-center gap-2 bg-[#e0ee56] text-[#14212b] px-5 py-3 text-xs font-black uppercase tracking-wider hover:bg-[#d4e24a] cursor-pointer"
              >
                Browse All Products <ArrowRight className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3D Isometric Interactive Commerce Showcase (Hero Right Side)
// ---------------------------------------------------------------------------

function HeroCommerce3DShowcase({
  stats,
  categories,
  products,
  recentDispatches = [],
  categoriesLoading,
  onBrowseAll,
}: {
  stats: PlatformStats | null;
  categories: Category[];
  products: Product[];
  recentDispatches?: RecentDispatch[];
  categoriesLoading: boolean;
  onBrowseAll: () => void;
}) {
  const [tickerIndex, setTickerIndex] = useState(0);
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });

  const liveFeeds = (recentDispatches && recentDispatches.length > 0)
    ? recentDispatches.map((d) => {
        let FeedIcon = Package;
        if (d.status === 'Delivered') FeedIcon = CheckCircle2;
        else if (d.status === 'Shipped') FeedIcon = Truck;
        else if (d.status === 'Processing') FeedIcon = RefreshCw;

        const timeStr = d.order_date
          ? new Date(d.order_date.replace(' ', 'T')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
          : 'Verified';

        return {
          city: d.city || 'Lagos State',
          label: `Order #${d.order_number}`,
          detail: `${d.item_summary} · ${d.status}`,
          time: timeStr,
          icon: FeedIcon,
        };
      })
    : [
        { city: 'Ikeja, Lagos State', label: 'Order #SHP-9104', detail: 'Dispatched via Express Courier', time: 'Just now', icon: Truck },
        { city: 'Wuse II, Abuja FCT', label: 'Order #SHP-9105', detail: 'Verified & Packed at Hub', time: '2m ago', icon: Package },
        { city: 'GRA, Port Harcourt', label: 'Order #SHP-9106', detail: 'Out for Local Delivery', time: '5m ago', icon: CheckCircle2 },
        { city: 'Bodija, Ibadan', label: 'Order #SHP-9107', detail: 'Direct Wholesale Fulfillment', time: '8m ago', icon: ShieldCheck },
      ];

  useEffect(() => {
    const timer = setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % liveFeeds.length);
    }, 3200);
    return () => clearInterval(timer);
  }, [liveFeeds.length]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 16;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -16;
    setMouseOffset({ x, y });
  };

  const handleMouseLeave = () => {
    setMouseOffset({ x: 0, y: 0 });
  };

  const currentFeed = liveFeeds[tickerIndex % liveFeeds.length];
  const FeedIcon = currentFeed.icon;

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full max-w-lg mx-auto lg:max-w-none pt-6 lg:pt-0 [perspective:1400px] select-none"
    >
      {/* Ambient background glow */}
      <div className="absolute -inset-4 bg-gradient-to-tr from-[#e0ee56]/15 via-[#9a4e2c]/10 to-transparent blur-2xl rounded-full pointer-events-none" />

      {/* 3D Isometric Card Container */}
      <div
        className="relative bg-gradient-to-b from-[#1b2b38] to-[#14212b] border border-white/20 p-6 sm:p-8 shadow-2xl transition-transform duration-300 ease-out"
        style={{
          transform: `rotateX(${10 + mouseOffset.y}deg) rotateY(${-12 + mouseOffset.x}deg) translateZ(10px)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Top Header Badge */}
        <div className="flex items-center justify-between pb-5 border-b border-white/15">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#e0ee56] opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#e0ee56]" />
            </span>
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] text-[#e0ee56]">
              Live Fulfillment Matrix
            </span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
            Past Orders Database
          </span>
        </div>

        {/* 3D Isometric Staged Crate / Cart Graphic */}
        <div className="py-6 sm:py-8 flex items-center justify-center">
          <div className="relative w-48 h-40 sm:w-56 sm:h-44 [perspective:900px] flex items-center justify-center">
            {/* Base platform shadow */}
            <div className="absolute w-40 h-24 bg-black/40 rounded-full blur-md transform -rotate-12 translate-y-16" />

            {/* Central 3D Cart Cube */}
            <div
              className="relative w-28 h-28 sm:w-32 sm:h-32 [transform-style:preserve-3d] transition-transform duration-500 hover:scale-105"
              style={{
                transform: 'rotateX(-24deg) rotateY(32deg)',
              }}
            >
              {/* Front Face */}
              <div className="absolute inset-0 bg-gradient-to-br from-[#1e3445] to-[#101b24] border border-[#e0ee56]/40 flex flex-col items-center justify-center shadow-lg transform translate-z-[56px] sm:translate-z-[64px]">
                <Package className="size-8 text-[#e0ee56] animate-pulse" />
                <span className="mt-1 text-[9px] font-black uppercase tracking-widest text-white/90">ShopIt Cargo</span>
                <span className="text-[8px] text-[#e0ee56] font-mono font-bold">100% Verified</span>
              </div>

              {/* Right Face */}
              <div
                className="absolute inset-0 bg-[#0d1720] border border-white/10 flex flex-col items-center justify-center text-white/60 text-[8px] font-mono font-bold tracking-widest uppercase origin-right"
                style={{ transform: 'rotateY(90deg) translateZ(0px)' }}
              >
                <span>Express</span>
                <Truck className="size-4 my-1 text-white/40" />
                <span>Transit</span>
              </div>

              {/* Top Face */}
              <div
                className="absolute inset-0 bg-gradient-to-tr from-[#254157] to-[#1a2d3c] border border-white/20 flex items-center justify-center origin-top shadow-inner"
                style={{ transform: 'rotateX(90deg) translateZ(0px)' }}
              >
                <div className="size-10 border border-[#e0ee56]/30 rounded-xs flex items-center justify-center bg-[#e0ee56]/10">
                  <span className="text-[9px] font-black text-[#e0ee56]">LIVE</span>
                </div>
              </div>
            </div>

            {/* Floating Floating Stat Badges */}
            <div
              className="absolute -top-1 -right-2 sm:-right-4 bg-[#14212b]/95 border border-[#e0ee56]/50 px-3 py-2 shadow-xl backdrop-blur-xs transform transition-all duration-300 hover:scale-105"
              style={{ transform: 'translateZ(30px)' }}
            >
              <p className="text-[9px] font-bold uppercase tracking-wider text-white/60">Verified Stock</p>
              <p className="text-base sm:text-lg font-black text-[#e0ee56]">
                {stats ? stats.total_products : products.length}
              </p>
            </div>

            <div
              className="absolute -bottom-2 -left-2 sm:-left-4 bg-[#14212b]/95 border border-white/20 px-3 py-2 shadow-xl backdrop-blur-xs transform transition-all duration-300 hover:scale-105"
              style={{ transform: 'translateZ(25px)' }}
            >
              <p className="text-[9px] font-bold uppercase tracking-wider text-white/60">Active Hubs</p>
              <p className="text-base sm:text-lg font-black text-white">
                {categoriesLoading ? '...' : `${categories.length} Sectors`}
              </p>
            </div>
          </div>
        </div>

        {/* Live Dispatch Ticker Bar */}
        <div className="bg-[#14212b] border border-white/15 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[10px] text-white/60 font-bold uppercase tracking-wider">
            <span className="flex items-center gap-1.5 text-[#e0ee56]">
              <FeedIcon className="size-3.5" />
              <span>{currentFeed.label}</span>
            </span>
            <span>{currentFeed.time}</span>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-black text-white">{currentFeed.city}</p>
              <p className="text-[11px] text-white/70">{currentFeed.detail}</p>
            </div>
            <button
              onClick={onBrowseAll}
              className="text-[10px] font-black uppercase tracking-wider text-[#e0ee56] hover:underline cursor-pointer ml-3 shrink-0"
            >
              Browse &rarr;
            </button>
          </div>
        </div>

        {/* Live Categories Chips */}
        <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-1.5 items-center">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/40 mr-1">Fast Sectors:</span>
          {categories.slice(0, 4).map((cat) => (
            <span
              key={cat.category_id}
              className="border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-white/80"
            >
              {cat.category_name}
            </span>
          ))}
          {categories.length > 4 && (
            <span className="text-[10px] text-[#e0ee56] font-bold">+{categories.length - 4} more</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// In-App Dedicated Legal Policy Pages (Dynamic from Database Settings)
// ---------------------------------------------------------------------------

function PrivacyPolicyView({
  settings,
  onBackToShop,
}: {
  settings: SiteSettings;
  onBackToShop: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#f5f5f1] text-[#14212b]">
      {/* Header Banner */}
      <section className="bg-[#14212b] px-4 sm:px-6 py-12 sm:py-16 text-[#f5f5f1]">
        <div className="mx-auto max-w-[1440px]">
          <button
            onClick={onBackToShop}
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#e0ee56] hover:underline cursor-pointer mb-6"
          >
            <ArrowLeft className="size-4" /> Back to Storefront
          </button>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#9a4e2c]">
            <ShieldCheck className="size-4" />
            <span>Legal &amp; Compliance</span>
          </div>
          <h1 className="mt-2 text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
            Privacy Policy
          </h1>
          <p className="mt-3 max-w-2xl text-xs sm:text-sm text-white/70 leading-relaxed">
            Your privacy and personal data protection are foundational to {settings.company_name}. This policy explains how we collect, safeguard, and responsibly process your information under applicable Nigerian data protection regulations.
          </p>
        </div>
      </section>

      {/* Main Content Sections */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 py-12">
        <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
          <div className="space-y-10">
            {/* Section 1 */}
            <div className="border border-[#14212b]/15 bg-white p-6 sm:p-8 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9a4e2c]">Section 01</span>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#14212b]">
                Information We Collect
              </h2>
              <p className="text-sm text-[#14212b]/80 leading-relaxed">
                When you browse our catalog, register an account, or place wholesale and retail orders through {settings.company_name}, we securely collect:
              </p>
              <ul className="list-disc pl-5 text-sm text-[#14212b]/80 space-y-2 pt-2">
                <li><strong className="font-bold text-[#14212b]">Identity Data:</strong> Full name, company trade details, and account credentials.</li>
                <li><strong className="font-bold text-[#14212b]">Contact Data:</strong> Primary delivery addresses across Nigeria, phone numbers for courier dispatch, and email addresses.</li>
                <li><strong className="font-bold text-[#14212b]">Transactional Records:</strong> Order line items, payment reference hashes, invoices, and delivery signatures.</li>
                <li><strong className="font-bold text-[#14212b]">Referral &amp; Loyalty Data:</strong> Personal referral codes, reward balances, and coupon usage records.</li>
              </ul>
            </div>

            {/* Section 2 */}
            <div className="border border-[#14212b]/15 bg-white p-6 sm:p-8 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9a4e2c]">Section 02</span>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#14212b]">
                Payment Security &amp; Gateways
              </h2>
              <p className="text-sm text-[#14212b]/80 leading-relaxed">
                {settings.company_name} does NOT store raw debit or credit card credentials, CVVs, or bank PINs on our servers. All digital transactions are processed through PCI-DSS Level 1 certified Nigerian payment processors (including Paystack and Flutterwave) using bank-grade end-to-end TLS encryption.
              </p>
            </div>

            {/* Section 3 */}
            <div className="border border-[#14212b]/15 bg-white p-6 sm:p-8 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9a4e2c]">Section 03</span>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#14212b]">
                How We Use Your Data
              </h2>
              <p className="text-sm text-[#14212b]/80 leading-relaxed">
                We process your personal information strictly to fulfill our contractual commitments to you:
              </p>
              <ul className="list-disc pl-5 text-sm text-[#14212b]/80 space-y-2 pt-2">
                <li>Dispatching purchased stock to your verified destination via our logistics network.</li>
                <li>Sending automated order receipts, tracking numbers, and delivery status notifications.</li>
                <li>Processing referral rewards, coupon discounts, and customer support queries.</li>
                <li>Preventing fraudulent orders and securing the marketplace platform.</li>
              </ul>
            </div>

            {/* Section 4 */}
            <div className="border border-[#14212b]/15 bg-white p-6 sm:p-8 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9a4e2c]">Section 04</span>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#14212b]">
                Your Rights &amp; Data Control
              </h2>
              <p className="text-sm text-[#14212b]/80 leading-relaxed">
                Under the Nigeria Data Protection Act (NDPA), you hold the right to request access to your personal information, request corrections to your delivery profile, or request account closure at any time.
              </p>
            </div>
          </div>

          {/* Sidebar Info Card */}
          <div className="space-y-6">
            <div className="border border-[#14212b]/20 bg-[#14212b] text-[#f5f5f1] p-6 space-y-4">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#e0ee56]">Data Controller</p>
              <h3 className="text-lg font-black uppercase text-white">{settings.company_name}</h3>
              {settings.rc_number ? (
                <p className="text-xs text-white/60 font-mono">{settings.rc_number}</p>
              ) : null}

              <div className="pt-3 border-t border-white/15 space-y-3 text-xs text-white/80">
                {settings.office_address ? (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="size-4 text-[#e0ee56] shrink-0 mt-0.5" />
                    <span>{settings.office_address}</span>
                  </div>
                ) : null}
                {settings.primary_email ? (
                  <div className="flex items-center gap-2.5">
                    <Mail className="size-4 text-[#e0ee56] shrink-0" />
                    <span>{settings.primary_email}</span>
                  </div>
                ) : null}
                {settings.support_phone ? (
                  <div className="flex items-center gap-2.5">
                    <Truck className="size-4 text-[#e0ee56] shrink-0" />
                    <span>{settings.support_phone}</span>
                  </div>
                ) : null}
              </div>

              <div className="pt-4 border-t border-white/15">
                <button
                  onClick={onBackToShop}
                  className="w-full bg-[#e0ee56] text-[#14212b] py-3 text-xs font-black uppercase tracking-wider hover:bg-[#d4e24a] cursor-pointer"
                >
                  Return to Shopping
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function DeliveryReturnsView({
  settings,
  onBackToShop,
}: {
  settings: SiteSettings;
  onBackToShop: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#f5f5f1] text-[#14212b]">
      {/* Header Banner */}
      <section className="bg-[#14212b] px-4 sm:px-6 py-12 sm:py-16 text-[#f5f5f1]">
        <div className="mx-auto max-w-[1440px]">
          <button
            onClick={onBackToShop}
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#e0ee56] hover:underline cursor-pointer mb-6"
          >
            <ArrowLeft className="size-4" /> Back to Storefront
          </button>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#9a4e2c]">
            <Truck className="size-4" />
            <span>Logistics &amp; Customer Care</span>
          </div>
          <h1 className="mt-2 text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
            Delivery &amp; Returns Policy
          </h1>
          <p className="mt-3 max-w-2xl text-xs sm:text-sm text-white/70 leading-relaxed">
            Fast, secure, and transparent fulfillment across Nigeria. Everything you need to know regarding dispatch timelines, receiving shipments, and our straightforward 7-day return guarantee.
          </p>
        </div>
      </section>

      {/* Main Content Sections */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 py-12">
        <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
          <div className="space-y-10">
            {/* Delivery Timelines */}
            <div className="border border-[#14212b]/15 bg-white p-6 sm:p-8 space-y-4">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9a4e2c]">Section 01</span>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#14212b]">
                Nationwide Delivery Timelines
              </h2>
              <p className="text-sm text-[#14212b]/80 leading-relaxed">
                All catalog products on {settings.company_name} represent verified physical inventory staged in our logistics warehouses:
              </p>
              <div className="grid gap-4 sm:grid-cols-2 pt-2">
                <div className="border border-[#14212b]/10 bg-[#f5f5f1] p-4 space-y-1.5">
                  <p className="text-xs font-black uppercase text-[#14212b]">Lagos State &amp; Environs</p>
                  <p className="text-lg font-black text-[#9a4e2c]">24 – 48 Hours</p>
                  <p className="text-xs text-[#14212b]/70">Express dispatch via local courier bikes &amp; vans directly to your doorstep.</p>
                </div>
                <div className="border border-[#14212b]/10 bg-[#f5f5f1] p-4 space-y-1.5">
                  <p className="text-xs font-black uppercase text-[#14212b]">Nationwide (All 36 States &amp; FCT)</p>
                  <p className="text-lg font-black text-[#9a4e2c]">2 – 5 Business Days</p>
                  <p className="text-xs text-[#14212b]/70">Interstate logistics transport with live tracking notifications via SMS &amp; email.</p>
                </div>
              </div>
            </div>

            {/* Inspection at Delivery */}
            <div className="border border-[#14212b]/15 bg-white p-6 sm:p-8 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9a4e2c]">Section 02</span>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#14212b]">
                Package Inspection at Delivery
              </h2>
              <p className="text-sm text-[#14212b]/80 leading-relaxed">
                For your safety and protection, we encourage customers or authorized representatives to inspect external packaging seals before acknowledging delivery. In the rare event of transit damage or broken seals, reject the package immediately or note the exception on the delivery manifest.
              </p>
            </div>

            {/* 7-Day Hassle-Free Returns */}
            <div className="border border-[#14212b]/15 bg-white p-6 sm:p-8 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9a4e2c]">Section 03</span>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#14212b]">
                7-Day Hassle-Free Returns
              </h2>
              <p className="text-sm text-[#14212b]/80 leading-relaxed">
                If an item received is defective, incorrect, or does not match product specifications, you may initiate a return within <strong className="font-bold text-[#14212b]">7 calendar days</strong> of receipt.
              </p>
              <ul className="list-disc pl-5 text-sm text-[#14212b]/80 space-y-2 pt-2">
                <li>Items must be in original condition with product packaging, user manuals, and warranty cards intact.</li>
                <li>Perishable food items, opened personal hygiene goods, and custom fabricated goods are non-returnable once accepted.</li>
              </ul>
            </div>

            {/* Refund Process */}
            <div className="border border-[#14212b]/15 bg-white p-6 sm:p-8 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9a4e2c]">Section 04</span>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#14212b]">
                Refund Processing
              </h2>
              <p className="text-sm text-[#14212b]/80 leading-relaxed">
                Once returned items pass inspection at our fulfillment center, your refund will be processed within <strong className="font-bold text-[#14212b]">3 to 5 business days</strong> via direct bank transfer or store credit in {settings.currency_code} ({settings.currency_symbol}).
              </p>
            </div>
          </div>

          {/* Support Sidebar */}
          <div className="space-y-6">
            <div className="border border-[#14212b]/20 bg-[#14212b] text-[#f5f5f1] p-6 space-y-4">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#e0ee56]">Need Delivery Support?</p>
              <h3 className="text-lg font-black uppercase text-white">Logistics Desk</h3>
              <p className="text-xs text-white/70 leading-relaxed">
                Our operations team is available Monday to Saturday to resolve any shipping or return queries.
              </p>

              <div className="pt-3 border-t border-white/15 space-y-3 text-xs text-white/80">
                {settings.support_phone ? (
                  <div className="flex items-center gap-2.5">
                    <Truck className="size-4 text-[#e0ee56] shrink-0" />
                    <span>{settings.support_phone}</span>
                  </div>
                ) : null}
                {settings.whatsapp_number ? (
                  <div className="flex items-center gap-2.5">
                    <span className="font-bold text-[#e0ee56]">WA:</span>
                    <span>{settings.whatsapp_number}</span>
                  </div>
                ) : null}
                {settings.primary_email ? (
                  <div className="flex items-center gap-2.5">
                    <Mail className="size-4 text-[#e0ee56] shrink-0" />
                    <span>{settings.primary_email}</span>
                  </div>
                ) : null}
              </div>

              <div className="pt-4 border-t border-white/15">
                <button
                  onClick={onBackToShop}
                  className="w-full bg-[#e0ee56] text-[#14212b] py-3 text-xs font-black uppercase tracking-wider hover:bg-[#d4e24a] cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
