import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { useShakti } from '../../context/ShaktiContext';
import { uploadProductImage } from '../../lib/storageService';
import { formatINR } from '../../lib/orders';
import { SHOP_PHOTOS } from '../../lib/menuData';
import { categorySchema, menuItemSchema, slugifyCategory } from '../../lib/validation';
import type { ItemAvailability, MenuItem } from '../../types';
import { useDialog } from '../../lib/useDialog';
import { SafeImage } from '../SafeImage';

const GALLERY_PRESETS = [
  { label: 'Grilled sandwich', url: SHOP_PHOTOS.grilledSandwich },
  { label: 'Open sub', url: SHOP_PHOTOS.subTandoori },
  { label: 'Cheese burger', url: SHOP_PHOTOS.cheeseBurger },
  { label: 'Black burger', url: SHOP_PHOTOS.blackBurger },
  { label: 'Tawa burger', url: SHOP_PHOTOS.tawaBurger },
  { label: 'Blue Moon', url: SHOP_PHOTOS.blueMoon },
];

const EMPTY_FORM = {
  id: '',
  name: '',
  description: '',
  categoryId: 'classic',
  price: '199',
  imageUrl: SHOP_PHOTOS.grilledSandwich as string,
  isVeg: true,
  isPopular: false,
  availability: 'available' as ItemAvailability,
  prepMinutes: '10',
};

export function MenuManagerPanel() {
  const {
    categories,
    menuItems,
    saveMenuItem,
    deleteMenuItem,
    updateItemAvailability,
    saveCategory,
    deleteCategory,
    showToast,
  } = useShakti();

  const [editingOpen, setEditingOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const dialogRef = useDialog(editingOpen, () => setEditingOpen(false));

  const openNewItem = () => {
    const defaultCat = categories[0]?.id || 'classic';
    setForm({ ...EMPTY_FORM, categoryId: defaultCat });
    setFormError(null);
    setEditingOpen(true);
  };

  const openEditItem = (item: MenuItem) => {
    setForm({
      id: item.id,
      name: item.name,
      description: item.description,
      categoryId: item.categoryId,
      price: String(item.price),
      imageUrl: item.imageUrl,
      isVeg: item.isVeg,
      isPopular: item.isPopular,
      availability: item.availability,
      prepMinutes: String(item.prepMinutes),
    });
    setFormError(null);
    setEditingOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadProductImage(file);
      setForm((prev) => ({ ...prev, imageUrl: url }));
      showToast('Image uploaded to Firebase Storage.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error
          ? `${err.message} You can also choose a gallery photo or paste an image URL.`
          : 'Storage upload unavailable. Select a gallery photo or paste an image URL.',
        'error',
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSaveItem = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cat = categories.find((c) => c.id === form.categoryId);
    if (!cat) {
      setFormError('Select a valid category.');
      return;
    }

    const parsed = menuItemSchema.safeParse({
      name: form.name,
      description: form.description,
      categoryId: cat.id,
      categoryName: cat.name,
      price: Number(form.price),
      imageUrl: form.imageUrl,
      isVeg: form.isVeg,
      isPopular: form.isPopular,
      availability: form.availability,
      prepMinutes: Number(form.prepMinutes),
      isDemo: true,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check product fields.');
      return;
    }

    setSaving(true);
    try {
      const id =
        form.id ||
        `item-${slugifyCategory(parsed.data.name) || 'dish'}-${Date.now().toString(36).slice(-4)}`;
      await saveMenuItem({
        id,
        ...parsed.data,
      });
      setEditingOpen(false);
    } catch {
      setFormError('This product could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    const slug = slugifyCategory(newCategoryName);
    const parsed = categorySchema.safeParse({
      name: newCategoryName,
      slug,
      sortOrder: categories.length + 1,
      isActive: true,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Enter a valid category name.', 'error');
      return;
    }
    if (categories.some((c) => c.id === slug)) {
      showToast('That category already exists.', 'info');
      return;
    }
    try {
      await saveCategory({ id: slug, ...parsed.data });
      setNewCategoryName('');
    } catch {
      showToast('The category was not saved. Try again.', 'error');
    }
  };

  const visibleItems =
    catFilter === 'all' ? menuItems : menuItems.filter((i) => i.categoryId === catFilter);

  return (
    <div className="space-y-8">
      {/* Category Management Strip */}
      <section className="bg-white border border-cream-300 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-charcoal-900">Categories</h2>
            <p className="text-xs text-charcoal-500 mt-0.5">
              Organize menu sections shown on the QR storefront
            </p>
          </div>
          <form onSubmit={handleAddCategory} className="flex items-center gap-2">
            <label htmlFor="new-category-input" className="sr-only">
              New category name
            </label>
            <input
              id="new-category-input"
              type="text"
              maxLength={40}
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category..."
              className="px-3.5 py-2 text-xs rounded-lg border border-cream-300 bg-cream-50 focus:outline-none focus:border-saffron-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-charcoal-900 text-cream-50 text-xs font-semibold hover:bg-charcoal-800 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const count = menuItems.filter((m) => m.categoryId === cat.id).length;
            return (
              <div
                key={cat.id}
                className="inline-flex items-center gap-2 pl-3.5 pr-2 py-1.5 rounded-lg bg-cream-100 border border-cream-300 text-xs"
              >
                <span className="font-medium text-charcoal-900">{cat.name}</span>
                <span className="font-mono text-charcoal-400 tabular-nums">{count}</span>
                <button
                  type="button"
                  disabled={count > 0}
                  title={count > 0 ? 'Remove items in this category first' : `Delete ${cat.name}`}
                  aria-label={`Delete category ${cat.name}`}
                  onClick={() => void deleteCategory(cat.id)}
                  className="p-1 text-charcoal-400 hover:text-red-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Product Catalog Table */}
      <section className="bg-white border border-cream-300 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-cream-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-base font-semibold text-charcoal-900">Menu Products</h2>
            <select
              aria-label="Filter menu products by category"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-cream-300 bg-cream-50 text-charcoal-800"
            >
              <option value="all">All categories ({menuItems.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={openNewItem}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-saffron-500 text-white text-xs font-semibold hover:bg-saffron-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Product
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream-50 border-b border-cream-200 text-xs text-charcoal-500">
              <tr>
                <th className="py-3 px-6 font-medium">Product</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right">Price</th>
                <th className="py-3 px-4 font-medium">Availability</th>
                <th className="py-3 px-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {visibleItems.map((item) => (
                <tr key={item.id} className="hover:bg-cream-50/70">
                  <td className="py-3 px-6">
                    <div className="flex items-center gap-3">
                      <SafeImage
                        src={item.imageUrl}
                        sizes="44px"
                        alt={item.name}
                        className="w-11 h-11 rounded-lg object-cover border border-cream-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-charcoal-900 truncate">{item.name}</p>
                        <p className="text-xs text-charcoal-500">
                          {item.prepMinutes} min · {item.isPopular ? 'Popular' : 'Standard'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-charcoal-600 whitespace-nowrap">
                    {item.categoryName}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-charcoal-900 whitespace-nowrap">
                    {formatINR(item.price)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <select
                      aria-label={`Availability for ${item.name}`}
                      value={item.availability}
                      onChange={(e) =>
                        void updateItemAvailability(item.id, e.target.value as ItemAvailability)
                      }
                      className="px-2.5 py-1.5 text-xs rounded-md border border-cream-300 bg-white font-medium text-charcoal-800 cursor-pointer"
                    >
                      <option value="available">Available</option>
                      <option value="sold_out">Sold Out</option>
                      <option value="unavailable">Hidden / Unavailable</option>
                    </select>
                  </td>
                  <td className="py-3 px-6 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        aria-label={`Edit ${item.name}`}
                        className="p-2 rounded-lg text-charcoal-600 hover:bg-cream-200 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete ${item.name} from the menu?`)) void deleteMenuItem(item.id);
                        }}
                        aria-label={`Delete ${item.name}`}
                        className="p-2 rounded-lg text-charcoal-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Product Add/Edit Modal */}
      {editingOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? 'Edit product' : 'Add product'}
        >
          <div
            className="fixed inset-0 bg-charcoal-950/60 backdrop-blur-[2px]"
            onClick={() => setEditingOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveItem}
            className="relative z-10 w-full max-w-lg max-h-[90vh] flex flex-col bg-cream-50 border border-cream-300 rounded-xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-cream-300 flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-charcoal-900">
                {form.id ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOpen(false)}
                aria-label="Close product dialog"
                className="p-1.5 rounded-lg text-charcoal-500 hover:bg-cream-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div>
                <label htmlFor="item-name" className="block text-xs font-medium text-charcoal-700 mb-1">
                  Product name
                </label>
                <input
                  id="item-name"
                  required
                  maxLength={80}
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-cream-300 bg-white focus:outline-none focus:border-saffron-500"
                />
              </div>

              <div>
                <label htmlFor="item-desc" className="block text-xs font-medium text-charcoal-700 mb-1">
                  Description
                </label>
                <textarea
                  id="item-desc"
                  rows={2}
                  maxLength={280}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-cream-300 bg-white focus:outline-none focus:border-saffron-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="item-cat" className="block text-xs font-medium text-charcoal-700 mb-1">
                    Category
                  </label>
                  <select
                    id="item-cat"
                    value={form.categoryId}
                    onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-cream-300 bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="item-price" className="block text-xs font-medium text-charcoal-700 mb-1">
                    Price (₹)
                  </label>
                  <input
                    id="item-price"
                    type="number"
                    min={1}
                    max={25000}
                    required
                    value={form.price}
                    onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-cream-300 bg-white font-mono"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="item-prep" className="block text-xs font-medium text-charcoal-700 mb-1">
                    Prep (min)
                  </label>
                  <input
                    id="item-prep"
                    type="number"
                    min={1}
                    max={180}
                    required
                    value={form.prepMinutes}
                    onChange={(e) => setForm((p) => ({ ...p, prepMinutes: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-cream-300 bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-charcoal-700 mb-1.5">
                  Product photograph
                </label>
                <div className="flex items-center gap-3 mb-2">
                  <SafeImage
                    src={form.imageUrl}
                    sizes="64px"
                    alt="Preview"
                    className="w-16 h-12 rounded-lg object-cover border border-cream-300 shrink-0"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-cream-400 bg-white text-xs font-medium text-charcoal-800 hover:bg-cream-100 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Uploading...' : 'Upload to Storage'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleImageUpload(e)}
                      className="sr-only"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {GALLERY_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, imageUrl: preset.url }))}
                      className={`px-2 py-1 rounded text-[11px] border cursor-pointer ${
                        form.imageUrl === preset.url
                          ? 'bg-charcoal-900 text-cream-50 border-charcoal-900'
                          : 'bg-white text-charcoal-600 border-cream-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={500}
                  value={form.imageUrl}
                  onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="Or paste HTTPS image URL"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-cream-300 bg-white font-mono"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-medium text-charcoal-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isVeg}
                    onChange={(e) => setForm((p) => ({ ...p, isVeg: e.target.checked }))}
                  />
                  Vegetarian item
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPopular}
                    onChange={(e) => setForm((p) => ({ ...p, isPopular: e.target.checked }))}
                  />
                  Feature in Popular Items
                </label>
              </div>

              {formError && (
                <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {formError}
                </p>
              )}
            </div>

            <div className="px-6 py-4 bg-white border-t border-cream-300 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingOpen(false)}
                className="px-4 py-2 rounded-lg border border-cream-300 text-xs font-semibold text-charcoal-700 hover:bg-cream-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-saffron-500 text-white text-xs font-semibold hover:bg-saffron-600 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
