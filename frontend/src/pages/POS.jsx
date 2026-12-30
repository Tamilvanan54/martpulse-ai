import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  CreditCard,
  Banknote,
  Smartphone,
  Printer,
  AlertTriangle,
} from 'lucide-react';
import api from '../api/axios';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatINR, formatDateTime, PRODUCT_CATEGORIES } from '../utils/format';

const PAYMENT_MODES = [
  { id: 'UPI', label: 'UPI', icon: Smartphone },
  { id: 'Cash', label: 'Cash', icon: Banknote },
  { id: 'Card', label: 'Card', icon: CreditCard },
];

const POS = () => {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  const [cart, setCart] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [addToDue, setAddToDue] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const loadPosData = async () => {
    try {
      const [prodRes, custRes] = await Promise.all([api.get('/products'), api.get('/customers')]);
      setProducts(prodRes.data.products || []);
      setCustomers(custRes.data.customers || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load POS catalog');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosData();
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      }
      return true;
    });
  }, [products, search, category]);

  const addToCart = (product) => {
    if (product.stockQty <= 0) return;
    setError('');
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.productId === product._id);
      if (idx >= 0) {
        if (prev[idx].qty >= product.stockQty) return prev;
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          unitPrice: product.sellingPrice,
          gstPercent: product.gstPercent || 0,
          maxStock: product.stockQty,
          qty: 1,
        },
      ];
    });
  };

  const updateQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          if (nextQty > item.maxStock) return item;
          return { ...item, qty: nextQty };
        })
        .filter(Boolean)
    );
  };

  const totals = useMemo(() => {
    let base = 0;
    let gst = 0;
    for (const item of cart) {
      const lineBase = item.unitPrice * item.qty;
      const lineGst = (lineBase * item.gstPercent) / 100;
      base += lineBase;
      gst += lineGst;
    }
    return {
      base: Math.round(base * 100) / 100,
      gst: Math.round(gst * 100) / 100,
      grandTotal: Math.round((base + gst) * 100) / 100,
    };
  }, [cart]);

  const completeSale = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post('/sales', {
        items: cart.map((item) => ({ productId: item.productId, qty: item.qty })),
        paymentMode,
        customerId: selectedCustomer || null,
        addToDue: Boolean(selectedCustomer && addToDue),
      });
      setReceipt(data);
      setCart([]);
      setSelectedCustomer('');
      setAddToDue(false);
      await loadPosData();
    } catch (err) {
      setError(err.response?.data?.message || 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Preparing POS terminal..." />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">POS Billing Terminal</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Fast supermarket checkout with auto GST, stock decrement & low-stock alerts
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Left: Product catalog */}
        <div className="xl:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Scan SKU or search product name..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {['All', ...PRODUCT_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    category === cat
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredProducts.map((p) => {
              const inCart = cart.find((i) => i.productId === p._id);
              const outOfStock = p.stockQty <= 0;
              return (
                <button
                  key={p._id}
                  onClick={() => addToCart(p)}
                  disabled={outOfStock}
                  className={`text-left p-4 rounded-2xl border bg-white transition-all shadow-sm flex flex-col justify-between ${
                    outOfStock
                      ? 'opacity-50 cursor-not-allowed border-slate-200'
                      : inCart
                        ? 'border-indigo-400 ring-2 ring-indigo-100 hover:shadow-md'
                        : 'border-slate-200/80 hover:border-indigo-300 hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-mono text-slate-400">{p.sku}</span>
                      <Badge variant={p.isLowStock ? 'rose' : 'slate'}>{p.stockQty} left</Badge>
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">{p.name}</h3>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {p.category} · GST {p.gstPercent}%
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-base font-extrabold text-indigo-600">{formatINR(p.sellingPrice)}</span>
                    <span className="text-xs font-semibold text-slate-600">
                      {inCart ? `${inCart.qty} in cart` : outOfStock ? 'Out' : '+ Add'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Cart & Checkout */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/50 p-5 sticky top-20 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-indigo-600" />
              <h2 className="font-bold text-slate-900">Current Bill</h2>
            </div>
            <Badge variant="indigo">{cart.reduce((s, i) => s + i.qty, 0)} items</Badge>
          </div>

          {/* Cart Items */}
          <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
            {cart.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">
                Tap products on the left to start billing.
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.productId}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {formatINR(item.unitPrice)} + {item.gstPercent}% GST
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => updateQty(item.productId, -1)}
                      className="w-6 h-6 rounded-md bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold">{item.qty}</span>
                    <button
                      onClick={() => updateQty(item.productId, 1)}
                      className="w-6 h-6 rounded-md bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => setCart((prev) => prev.filter((i) => i.productId !== item.productId))}
                      className="p-1 text-slate-400 hover:text-rose-600 ml-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Customer selector */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-600">Customer (Optional)</label>
            <select
              value={selectedCustomer}
              onChange={(e) => {
                setSelectedCustomer(e.target.value);
                if (!e.target.value) setAddToDue(false);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>

            {selectedCustomer && (
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={addToDue}
                  onChange={(e) => setAddToDue(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Record bill as pending credit due
              </label>
            )}
          </div>

          {/* Payment mode */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">Payment Mode</label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_MODES.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMode(id)}
                  className={`py-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                    paymentMode === id
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Bill Summary */}
          <div className="bg-slate-50 rounded-xl p-3.5 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatINR(totals.base, 2)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST Tax</span>
              <span>{formatINR(totals.gst, 2)}</span>
            </div>
            <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-200">
              <span>Total</span>
              <span className="text-indigo-600">{formatINR(totals.grandTotal, 2)}</span>
            </div>
          </div>

          <button
            onClick={completeSale}
            disabled={cart.length === 0 || submitting}
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-md shadow-emerald-200"
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Processing Invoice...' : `Complete Sale · ${formatINR(totals.grandTotal, 2)}`}
          </button>
        </div>
      </div>

      {/* Receipt Modal */}
      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Sale Completed!"
        subtitle={`Invoice ${receipt?.sale?.invoiceNo}`}
        size="sm"
      >
        {receipt?.sale && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Invoice #</span>
                <span className="font-mono font-bold text-slate-900">{receipt.sale.invoiceNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date</span>
                <span className="font-medium text-slate-800">{formatDateTime(receipt.sale.soldAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode</span>
                <Badge variant="emerald">{receipt.sale.paymentMode}</Badge>
              </div>
              {receipt.sale.customerId && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer</span>
                  <span className="font-medium text-slate-800">{receipt.sale.customerId.name}</span>
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {receipt.sale.items.map((item, idx) => (
                <div key={idx} className="py-2 flex justify-between">
                  <span>
                    <strong className="text-slate-800">{item.name}</strong> × {item.qty}
                  </span>
                  <span className="font-semibold text-slate-900">{formatINR(item.subtotal, 2)}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 pt-3 flex justify-between text-sm font-extrabold text-slate-900">
              <span>Grand Total (incl. {formatINR(receipt.sale.gstAmount, 2)} GST)</span>
              <span className="text-emerald-600">{formatINR(receipt.sale.totalAmount, 2)}</span>
            </div>

            {receipt.alertsTriggered > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{receipt.alertsTriggered} Low-Stock Alert(s) Auto-Generated!</p>
                  <p className="mt-0.5">{receipt.alerts[0]?.message}</p>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button
                onClick={() => setReceipt(null)}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
              >
                New Bill
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default POS;
