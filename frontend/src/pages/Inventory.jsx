import React, { useEffect, useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Upload,
  Edit2,
  Trash2,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Download,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatINR, formatDate, PRODUCT_CATEGORIES } from '../utils/format';

const EMPTY_FORM = {
  sku: '',
  name: '',
  category: 'Dairy',
  costPrice: '',
  sellingPrice: '',
  gstPercent: 5,
  stockQty: '',
  reorderLevel: 15,
  expiryDate: '',
  supplierName: '',
};

const SAMPLE_CSV = `sku,name,category,costPrice,sellingPrice,gstPercent,stockQty,reorderLevel,expiryDate,supplierName
SNK-901,Parle-G Gold Biscuits 1kg,Snacks,105,130,18,35,12,2027-06-30,Parle Products
BEV-902,Red Label Tea 250g,Beverages,118,145,5,28,10,2027-08-15,HUL Distributors`;

const Inventory = () => {
  const { isManagerOrOwner } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [importOpen, setImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const fetchProducts = async () => {
    try {
      const { data } = await api.get('/products');
      setProducts(data.products || []);
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Failed to load inventory' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (statusFilter === 'low-stock' && !p.isLowStock) return false;
      if (statusFilter === 'expiring-soon' && !p.isExpiringSoon) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.supplierName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, search, category, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (product) => {
    setEditing(product);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      costPrice: product.costPrice,
      sellingPrice: product.sellingPrice,
      gstPercent: product.gstPercent ?? 5,
      stockQty: product.stockQty,
      reorderLevel: product.reorderLevel,
      expiryDate: product.expiryDate ? new Date(product.expiryDate).toISOString().slice(0, 10) : '',
      supplierName: product.supplierName || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        ...form,
        costPrice: Number(form.costPrice),
        sellingPrice: Number(form.sellingPrice),
        gstPercent: Number(form.gstPercent),
        stockQty: Number(form.stockQty),
        reorderLevel: Number(form.reorderLevel),
        expiryDate: form.expiryDate || null,
      };
      if (editing) {
        await api.put(`/products/${editing._id}`, payload);
        setFeedback({ type: 'success', msg: `Updated "${form.name}" successfully.` });
      } else {
        await api.post('/products', payload);
        setFeedback({ type: 'success', msg: `Added "${form.name}" to inventory.` });
      }
      setModalOpen(false);
      await fetchProducts();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Failed to save product.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete "${product.name}" (${product.sku})?`)) return;
    try {
      await api.delete(`/products/${product._id}`);
      setFeedback({ type: 'success', msg: `Deleted "${product.name}".` });
      await fetchProducts();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.response?.data?.message || 'Delete failed.' });
    }
  };

  const handleCsvImport = async (e) => {
    e.preventDefault();
    if (!csvFile) return;
    setImporting(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append('file', csvFile);
      const { data } = await api.post('/products/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(data);
      await fetchProducts();
    } catch (err) {
      setImportResult({ error: err.response?.data?.message || 'CSV import failed.' });
    } finally {
      setImporting(false);
    }
  };

  const downloadSampleCSV = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'martpulse_sample_products.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const lowCount = products.filter((p) => p.isLowStock).length;
  const expiryCount = products.filter((p) => p.isExpiringSoon).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Inventory Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {products.length} SKUs · <span className="text-rose-600 font-semibold">{lowCount} low stock</span> ·{' '}
            <span className="text-amber-600 font-semibold">{expiryCount} expiring soon</span>
          </p>
        </div>

        {isManagerOrOwner && (
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => {
                setImportResult(null);
                setCsvFile(null);
                setImportOpen(true);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            >
              <Upload className="w-4 h-4" />
              CSV Import
            </button>
            <button
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <span>{feedback.msg}</span>
          <button onClick={() => setFeedback(null)} className="font-bold ml-4">
            ×
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name, SKU, or supplier..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value="All">All Categories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {[
            { id: 'all', label: 'All' },
            { id: 'low-stock', label: `Low (${lowCount})` },
            { id: 'expiring-soon', label: `Expiring (${expiryCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === tab.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading inventory..." />
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm">No products match your current filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3 text-right">Cost / Selling</th>
                  <th className="py-3 px-3 text-right">GST</th>
                  <th className="py-3 px-3 text-right">Stock</th>
                  <th className="py-3 px-3">Expiry</th>
                  <th className="py-3 px-3">Status</th>
                  {isManagerOrOwner && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-[11px] text-slate-400">
                        <span className="font-mono">{p.sku}</span> · {p.supplierName}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant="indigo">{p.category}</Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <p className="font-semibold text-slate-900">{formatINR(p.sellingPrice)}</p>
                      <p className="text-[11px] text-slate-400">Cost {formatINR(p.costPrice)}</p>
                    </td>
                    <td className="py-3 px-3 text-right text-slate-600">{p.gstPercent}%</td>
                    <td className="py-3 px-3 text-right">
                      <span className={`font-bold ${p.isLowStock ? 'text-rose-600' : 'text-slate-900'}`}>
                        {p.stockQty}
                      </span>
                      <span className="text-[11px] text-slate-400 block">Min {p.reorderLevel}</span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">{formatDate(p.expiryDate)}</td>
                    <td className="py-3 px-3">
                      <div className="flex flex-col gap-1 items-start">
                        {p.isLowStock && (
                          <Badge variant="rose">
                            <AlertTriangle className="w-3 h-3" /> Low Stock
                          </Badge>
                        )}
                        {p.isExpiringSoon && (
                          <Badge variant="amber">
                            <Clock className="w-3 h-3" /> {p.daysToExpiry <= 0 ? 'Expired' : `${p.daysToExpiry}d left`}
                          </Badge>
                        )}
                        {!p.isLowStock && !p.isExpiringSoon && (
                          <Badge variant="emerald">
                            <CheckCircle2 className="w-3 h-3" /> Healthy
                          </Badge>
                        )}
                      </div>
                    </td>
                    {isManagerOrOwner && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => openEdit(p)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors ml-1"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Product' : 'Add New Product'}
        subtitle="Changes automatically update low-stock alerts"
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">SKU *</label>
            <input
              required
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="DAI-005"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category *</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Product Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Amul Gold Milk 1L"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Cost Price (₹) *</label>
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={form.costPrice}
              onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Selling Price (₹) *</label>
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={form.sellingPrice}
              onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Stock Quantity *</label>
            <input
              required
              type="number"
              min="0"
              value={form.stockQty}
              onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Reorder Level *</label>
            <input
              required
              type="number"
              min="0"
              value={form.reorderLevel}
              onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">GST %</label>
            <input
              type="number"
              min="0"
              max="28"
              value={form.gstPercent}
              onChange={(e) => setForm({ ...form, gstPercent: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Expiry Date</label>
            <input
              type="date"
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Supplier Name</label>
            <input
              value={form.supplierName}
              onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
              placeholder="e.g. Amul Dairy Hub"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Import Products via CSV"
        subtitle="Migrate existing supermarket spreadsheets in one click"
      >
        <form onSubmit={handleCsvImport} className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
            <p className="font-semibold text-slate-800">Expected CSV columns:</p>
            <code className="block bg-white border border-slate-200 rounded-lg p-2 text-[11px] overflow-x-auto">
              sku,name,category,costPrice,sellingPrice,gstPercent,stockQty,reorderLevel,expiryDate,supplierName
            </code>
            <button
              type="button"
              onClick={downloadSampleCSV}
              className="inline-flex items-center gap-1.5 text-indigo-600 font-semibold hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              Download sample CSV template
            </button>
          </div>

          <input
            type="file"
            accept=".csv,text/csv"
            required
            onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
            className="w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold hover:file:bg-indigo-100"
          />

          {importResult && (
            <div
              className={`p-3 rounded-xl text-xs border ${
                importResult.error
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              {importResult.error ? importResult.error : importResult.message}
              {importResult.errors?.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-rose-600">
                  {importResult.errors.map((er, i) => (
                    <li key={i}>{er}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={!csvFile || importing}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {importing ? 'Importing...' : 'Upload & Import'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Inventory;
