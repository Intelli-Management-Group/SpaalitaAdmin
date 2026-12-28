import { fireEvent, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { describe, expect, it } from 'vitest';
import CategoryForm from '../../src/pages/Category/CategoryForm';
import GiftCardForm from '../../src/pages/GiftCard/GiftCardForm';
import ProductForm from '../../src/pages/Product/ProductForm';
import { api, reply } from '../fakeApi';
import { byName, renderPage } from '../render';

const CATEGORIES = [
  { _id: 'c1', name: 'Skin', children: [{ _id: 'c2', name: 'Creams' }, { _id: 'c3', name: 'Oils' }] },
  { _id: 'c4', name: 'Hair' },
];
const png = (name) => new File(['x'], name, { type: 'image/png' });
const saved = {
  _id: '7', productName: 'Rose Oil', sku: 'R1', price: 12.5, qty: 4, description: '<p>Soft</p>',
  slug: 'rose-oil', regular_price: '20', sale_price: '15', tax_status: 'taxable', shipping_required: false,
  shipping_taxable: true, stock_status: 'instock', availableOptions: ['50ml', '100ml'],
  categories: [{ _id: 'c1' }], productImages: ['one.jpg', 'two.jpg'],
};

const lists = () => api.on('get', '/category', { success: true, data: CATEGORIES });
const submit = (view) => view.user.click(view.container.querySelector('form button[type="submit"]'));
const banner = (view) => view.container.querySelector('.error-banner');
const previews = () => screen.queryAllByAltText(/^Product Preview/).map((i) => i.getAttribute('src'));
const fileInput = (view) => view.container.querySelector('input[type="file"]');
const redirected = (path) =>
  waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${path}$`)), { timeout: 3000 });

const openSelect = (view) =>
  fireEvent.keyDown(view.container.querySelector('input[role="combobox"]'), { key: 'ArrowDown' });
const choose = async (view, label) => {
  openSelect(view);
  const option = await waitFor(() => {
    const found = screen.getAllByRole('option').find((o) => o.textContent.includes(label));
    expect(found).toBeDefined();
    return found;
  });
  await view.user.click(option);
};

const catalog = [
  { name: 'Product', Page: ProductForm, base: '/products/edit', list: '/product', url: '/products' },
  { name: 'Gift card', Page: GiftCardForm, base: '/giftCards/edit', list: '/giftCards', url: '/giftcards' },
];

describe.each(catalog)('$name add and edit', ({ Page, base, list, url }) => {
  const openNew = () => {
    lists();
    return renderPage(<Page />, { url: `${base}/new`, path: `${base}/:id` });
  };
  const openEdit = async (record = saved) => {
    lists();
    api.on('get', `${url}/7`, { success: true, data: record });
    const view = renderPage(<Page />, { url: `${base}/7`, path: `${base}/:id` });
    await waitFor(() => expect(byName(view.container, 'sku')).toHaveValue('R1'));
    return view;
  };
  const fill = async (view, { category = true, image = true } = {}) => {
    await view.user.type(byName(view.container, 'name'), 'Rose Oil');
    await view.user.type(byName(view.container, 'sku'), 'R1');
    await view.user.type(byName(view.container, 'price'), '12.5');
    await view.user.type(byName(view.container, 'qty'), '4');
    await view.user.type(screen.getByLabelText('Rich text editor'), 'Soft');
    if (category) await choose(view, 'Skin');
    if (image) await view.user.upload(fileInput(view), png('a.png'));
  };

  it('generates the slug from the name', async () => {
    const view = openNew();
    await view.user.type(byName(view.container, 'name'), 'Rose & Oil 50ml');
    expect(byName(view.container, 'slug')).toHaveValue('rose-oil-50ml');
  });

  it('sets the stock status from the quantity', () => {
    const view = openNew();
    const qty = byName(view.container, 'qty');
    fireEvent.change(qty, { target: { value: '0' } });
    expect(byName(view.container, 'stock_status')).toHaveValue('outofstock');
    fireEvent.change(qty, { target: { value: '5' } });
    expect(byName(view.container, 'stock_status')).toHaveValue('instock');
  });

  it('restores In Stock after the quantity is cleared and retyped', async () => {
    const view = openNew();
    const qty = byName(view.container, 'qty');
    await view.user.type(qty, '0');
    await view.user.clear(qty);
    await view.user.type(qty, '5');
    expect(byName(view.container, 'stock_status')).toHaveValue('instock');
  });

  it('requires a category', async () => {
    const view = openNew();
    await fill(view, { category: false });
    await submit(view);
    expect(banner(view)).toHaveTextContent('Please select at least one category');
    expect(api.calls('post')).toHaveLength(0);
  });

  it('requires an image', async () => {
    const view = openNew();
    await fill(view, { image: false });
    await submit(view);
    expect(banner(view)).toHaveTextContent('Please add at least one image');
    expect(api.calls('post')).toHaveLength(0);
  });

  it('allows one parent category with one child', async () => {
    const view = openNew();
    await choose(view, 'Skin');
    await choose(view, 'Creams');
    openSelect(view);
    const disabled = (name) =>
      screen.getAllByRole('option').find((o) => o.textContent.includes(name)).getAttribute('aria-disabled');
    expect(disabled('Hair')).toBe('true');
    expect(disabled('Oils')).toBe('true');
  });

  it('creates the record and returns to the list', async () => {
    api.on('post', url, { success: true });
    const view = openNew();
    await fill(view);
    await view.user.selectOptions(byName(view.container, 'tax_status'), 'taxable');
    await view.user.selectOptions(byName(view.container, 'shipping_required'), 'false');
    await view.user.selectOptions(byName(view.container, 'shipping_taxable'), 'true');
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    const data = api.calls('post')[0].data;
    expect(data.get('productName')).toBe('Rose Oil');
    expect(data.get('price')).toBe('12.5');
    expect(data.get('tax_status')).toBe('taxable');
    expect(data.get('shipping_required')).toBe('false');
    expect(data.get('shipping_taxable')).toBe('true');
    expect(data.getAll('categories[]')).toEqual(['c1']);
    expect(data.getAll('productImages[]').map((f) => f.name)).toEqual(['a.png']);
    expect(toast.success).toHaveBeenCalledWith('Product added successfully!');
    await redirected(list);
  });

  it('shows the server error when saving fails', async () => {
    api.on('post', url, reply(409, { message: 'SKU already exists' }));
    const view = openNew();
    await fill(view);
    await submit(view);
    await waitFor(() => expect(banner(view)).toHaveTextContent('SKU already exists'));
    expect(screen.getByTestId('location')).toHaveTextContent(`${base}/new`);
  });

  it('removes a newly added image', async () => {
    const view = openNew();
    await view.user.upload(fileInput(view), [png('a.png'), png('b.png')]);
    expect(previews()).toHaveLength(2);
    await view.user.click(screen.getAllByRole('button', { name: 'Remove image' })[0]);
    expect(previews()).toHaveLength(1);
  });

  it('loads the saved values when editing', async () => {
    const view = await openEdit();
    expect(byName(view.container, 'name')).toHaveValue('Rose Oil');
    expect(byName(view.container, 'price')).toHaveValue(12.5);
    expect(byName(view.container, 'tax_status')).toHaveValue('taxable');
    expect(byName(view.container, 'shipping_required')).toHaveValue('false');
    expect(previews()).toHaveLength(2);
  });

  it('updates the record, keeping the images that were not removed', async () => {
    api.on('put', `${url}/7`, { success: true });
    const view = await openEdit();
    await view.user.click(screen.getAllByRole('button', { name: 'Remove image' })[0]);
    await submit(view);
    await waitFor(() => expect(api.calls('put')).toHaveLength(1));
    expect(api.calls('put')[0].data.getAll('existingImages[]')).toEqual(['two.jpg']);
    await redirected(list);
  });

  it('cancels without saving', async () => {
    const view = openNew();
    await view.user.click(screen.getByRole('button', { name: 'Cancel' }));
    await redirected(list);
    expect(api.calls('post')).toHaveLength(0);
  });

  it('keeps a saved slug when the record is opened, renamed and saved', async () => {
    api.on('put', `${url}/7`, { success: true });
    const view = await openEdit({ ...saved, slug: 'my-custom-slug' });
    expect(byName(view.container, 'slug')).toHaveValue('my-custom-slug');
    await view.user.type(byName(view.container, 'name'), ' New');
    await submit(view);
    await waitFor(() => expect(api.calls('put')).toHaveLength(1));
    expect(api.calls('put')[0].data.get('slug')).toBe('my-custom-slug');
  });

  it('creates a slug for a saved record that has none', async () => {
    const view = await openEdit({ ...saved, slug: '' });
    expect(byName(view.container, 'slug')).toHaveValue('rose-oil');
  });

  it('keeps a typed slug when the name changes', async () => {
    const view = openNew();
    const [name, slug] = [byName(view.container, 'name'), byName(view.container, 'slug')];
    await view.user.type(name, 'Rose');
    await view.user.clear(slug);
    await view.user.type(slug, 'my-link');
    await view.user.type(name, ' Oil');
    expect(slug).toHaveValue('my-link');
  });

  it('follows the name again after the slug is emptied', async () => {
    const view = openNew();
    const [name, slug] = [byName(view.container, 'name'), byName(view.container, 'slug')];
    await view.user.type(slug, 'my-link');
    await view.user.clear(slug);
    await view.user.type(name, 'Rose Oil');
    expect(slug).toHaveValue('rose-oil');
  });
});

describe('image reordering', () => {
  const drag = (from, to) => {
    const boxes = document.querySelectorAll('.image-preview-container');
    fireEvent.dragStart(boxes[from]);
    fireEvent.dragEnter(boxes[to]);
    fireEvent.dragEnd(boxes[from]);
  };

  describe.each([
    ['Product', ProductForm, '/products/edit', '/products'],
    ['Gift card', GiftCardForm, '/giftCards/edit', '/giftcards'],
  ])('%s', (_, Page, base, url) => {
    const open = async () => {
      lists();
      api.on('get', `${url}/7`, { success: true, data: saved });
      api.on('put', `${url}/7`, { success: true });
      const view = renderPage(<Page />, { url: `${base}/7`, path: `${base}/:id` });
      await waitFor(() => expect(previews()).toHaveLength(2));
      return view;
    };
    const save = async (view) => {
      await submit(view);
      await waitFor(() => expect(api.calls('put')).toHaveLength(1));
      const { data } = api.calls('put')[0];
      return {
        kept: data.getAll('existingImages[]'),
        added: data.getAll('productImages[]').map((f) => f.name),
        order: JSON.parse(data.get('imageOrder')),
      };
    };

    it('saves the dragged order of saved images', async () => {
      const view = await open();
      drag(1, 0);
      expect(previews()[0]).toContain('two.jpg');
      const sent = await save(view);
      expect(sent.kept).toEqual(['two.jpg', 'one.jpg']);
      expect(sent.order).toEqual(['two.jpg', 'one.jpg']);
    });

    it('saves a new image dragged to the front', async () => {
      const view = await open();
      await view.user.upload(fileInput(view), png('new.png'));
      drag(2, 0);
      expect((await save(view)).order).toEqual(['new:0', 'one.jpg', 'two.jpg']);
    });

    it('removes the right image after reordering', async () => {
      const view = await open();
      await view.user.upload(fileInput(view), [png('a.png'), png('b.png')]);
      drag(3, 0); // b, one, two, a
      await view.user.click(screen.getAllByRole('button', { name: 'Remove image' })[0]);
      await view.user.click(screen.getAllByRole('button', { name: 'Remove image' })[0]);
      const sent = await save(view);
      expect(sent).toEqual({ kept: ['two.jpg'], added: ['a.png'], order: ['two.jpg', 'new:0'] });
    });
  });
});

describe('Category add and edit', () => {
  const openEdit = async (record = {}) => {
    api.on('get', '/category/7', {
      success: true,
      data: { name: 'Skin', slug: 'skin', description: '<p>Care</p>', image: { src: '/uploads/s.jpg' }, ...record },
    });
    const view = renderPage(<CategoryForm />, { url: '/category/edit/7', path: '/category/edit/:id' });
    await waitFor(() => expect(byName(view.container, 'name')).toHaveValue('Skin'));
    return view;
  };

  it('loads and updates an existing category', async () => {
    api.on('put', '/category/7', { success: true });
    const view = await openEdit();
    expect(screen.getByAltText('Category Preview')).toBeInTheDocument();
    await submit(view);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Category updated successfully!'));
    await redirected('/category');
  });

  it('uploads a new image', async () => {
    api.on('put', '/category/7', { success: true });
    const view = await openEdit();
    await view.user.upload(fileInput(view), png('cat.png'));
    await submit(view);
    await waitFor(() => expect(api.calls('put')).toHaveLength(1));
    expect(api.calls('put')[0].data.get('image').name).toBe('cat.png');
  });

  it('removes the saved image', async () => {
    api.on('put', '/category/7', { success: true });
    const view = await openEdit();
    await view.user.click(view.container.querySelector('.image-preview-container button'));
    expect(screen.queryByAltText('Category Preview')).not.toBeInTheDocument();
    await submit(view);
    await waitFor(() => expect(api.calls('put')).toHaveLength(1));
    expect(api.calls('put')[0].data.get('removeImage')).toBe('true');
  });

  it('shows the server error when saving fails', async () => {
    api.on('put', '/category/7', reply(409, { message: 'Slug already used' }));
    const view = await openEdit();
    await submit(view);
    await waitFor(() => expect(banner(view)).toHaveTextContent('Slug already used'));
  });
});
