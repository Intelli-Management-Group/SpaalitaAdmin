import { screen, waitFor, within } from '@testing-library/react';
import { toast } from 'react-toastify';
import { describe, expect, it } from 'vitest';
import BookingPolicy from '../../src/pages/BookingPolicy/BookingPolicy';
import Category from '../../src/pages/Category/Category';
import Coupon from '../../src/pages/Coupon/Coupon';
import Gallery from '../../src/pages/Gallery/Gallery';
import GiftCard from '../../src/pages/GiftCard/giftcard';
import MonthlySpecial from '../../src/pages/MonthlySpecial/MonthlySpecial';
import OrderPage from '../../src/pages/Order/OrderPage';
import Product from '../../src/pages/Product/product';
import SeoPages from '../../src/pages/SEO/SeoPages';
import Services from '../../src/pages/Services/Services';
import User from '../../src/pages/User/User';
import { api, networkError, reply } from '../fakeApi';
import { renderPage } from '../render';

const ANY = /.*/;
const item = { _id: 'id1', createdAt: '2026-03-15T12:00:00' };

const modules = [
  {
    name: 'Products', Page: Product, api: '/products', text: 'Rose Oil', empty: 'No Products Found',
    row: { ...item, productName: 'Rose Oil', sku: 'R1', price: 10, qty: 3 },
    add: ['Add Product', '/products/edit/new'], editUrl: '/products/edit/id1',
    edit: 'Edit Rose Oil', del: 'Delete Rose Oil', deleted: 'Product deleted successfully!',
  },
  {
    name: 'Gift Cards', Page: GiftCard, api: '/giftcards', text: 'Holiday Card', empty: /No .*Found/,
    row: { ...item, productName: 'Holiday Card', sku: 'G1', price: 50, qty: 20 },
    add: ['Add Gift Card', '/giftCards/edit/new'], editUrl: '/giftCards/edit/id1',
    edit: 'Edit Holiday Card', del: 'Delete Holiday Card', deleted: 'Product deleted successfully!',
  },
  {
    name: 'Coupons', Page: Coupon, api: '/coupon', text: 'SAVE10', empty: 'No Coupon Found',
    row: { ...item, code: 'SAVE10', name: 'c', discountType: 'fixed', discountValue: 10 },
    add: ['Add Coupon', '/coupon/edit/new'], editUrl: '/coupon/edit/id1',
    edit: 'Edit c', del: 'Delete c', deleted: 'Coupon deleted successfully!',
  },
  {
    name: 'Services', Page: Services, api: '/services', text: 'Facials', empty: 'No Services Found',
    row: { ...item, serviceName: 'facials', serviceDescription: '<p>Glow</p>' },
    add: ['Add Service', '/services/edit/new'], editUrl: '/services/edit/id1',
    edit: 'Edit facials', del: 'Delete facials', deleted: 'Service deleted successfully!',
  },
  {
    name: 'SEO pages', Page: SeoPages, api: '/seo/admin/pages', text: 'Home title', empty: 'No SEO Pages Found',
    row: { ...item, title: 'Home title', path: '/home', status: 'active' },
    add: ['Add SEO Page', '/seo/edit/new'], editUrl: '/seo/edit/id1',
    edit: 'Edit /home', del: 'Delete /home', deleted: 'SEO page deleted successfully',
  },
  {
    name: 'Users', Page: User, api: '/users', text: 'jdoe', empty: 'No Users Found',
    row: { ...item, name: 'John', userName: 'jdoe', firstName: 'John', lastName: 'Doe', email: 'j@x.com', role: 'Customer' },
    add: ['Add User', '/user/edit/new'], editUrl: '/user/edit/id1',
    edit: 'Edit John', del: 'Delete John', deleted: 'Deleted',
  },
  {
    name: 'Monthly Special', Page: MonthlySpecial, api: '/monthly-special', text: 'March', empty: 'No Monthly Specials Item Found',
    row: { ...item, month: 'March', image: 'm.jpg' },
    add: ['Add Monthly Special', '/monthly-special/edit/new'], editUrl: '/monthly-special/edit/id1',
    edit: 'Edit March', del: 'Delete March', deleted: 'Monthly Special deleted successfully!',
  },
  {
    name: 'Booking Policy', Page: BookingPolicy, api: '/booking-policies', text: 'Cancellation', empty: 'No Policies Found',
    row: { ...item, title: 'Cancellation', description: '<p>24h notice</p>', status: 'inactive' },
    add: ['Add Booking Policy', '/bookingPolicy/edit/new'], editUrl: '/bookingPolicy/edit/id1',
    edit: 'Edit Cancellation', del: 'Delete Cancellation', deleted: 'BookingPolicy deleted successfully!',
  },
  {
    name: 'Gallery', Page: Gallery, api: '/gallery', text: '15-Mar-2026', empty: 'No Images Found',
    row: { ...item, url: '/uploads/g.jpg' },
    add: ['Add Gallery', '/gallery/edit/new'], editUrl: '/gallery/edit/id1',
    edit: 'Edit image id1', del: 'Delete image id1', deleted: 'Gallery deleted successfully!',
  },
];

const wait = { timeout: 3000 }; // some pages delay the first load by 600ms
const listReply = (data, pagination) => ({ success: true, data, ...(pagination && { pagination }) });

describe.each(modules)('$name list', (m) => {
  const open = async (data = [m.row]) => {
    api.on('get', m.api, listReply(data));
    const view = renderPage(<m.Page />);
    if (data.length) await screen.findByText(m.text, {}, wait);
    return view;
  };
  const confirm = (view) => view.user.click(within(view.container.querySelector('.confirm-dialog')).getByRole('button', { name: 'Delete' }));

  it('shows the records', async () => {
    await open();
    expect(screen.getByText(m.text)).toBeInTheDocument();
  });

  it('shows an empty state', async () => {
    await open([]);
    expect(await screen.findByRole('heading', { name: m.empty }, wait)).toBeInTheDocument();
  });

  it('opens the add form', async () => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: m.add[0] }));
    expect(screen.getByTestId('location')).toHaveTextContent(m.add[1]);
  });

  it('opens the edit form', async () => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: m.edit }));
    expect(screen.getByTestId('location')).toHaveTextContent(m.editUrl);
  });

  it('deletes after confirmation', async () => {
    api.on('delete', ANY, { success: true, message: 'Deleted' });
    const view = await open();
    await view.user.click(screen.getByRole('button', { name: m.del }));
    expect(api.calls('delete')).toHaveLength(0);
    api.on('get', m.api, listReply([]));
    await confirm(view);
    await waitFor(() => expect(toast.success.mock.calls[0]?.[0]).toBe(m.deleted));
    expect(api.calls('delete')[0].path).toMatch(/\/id1$/);
    await waitFor(() => expect(screen.queryByText(m.text)).not.toBeInTheDocument(), wait);
  });

  it('keeps the record when delete is cancelled', async () => {
    const view = await open();
    await view.user.click(screen.getByRole('button', { name: m.del }));
    await view.user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(api.calls('delete')).toHaveLength(0);
    expect(view.container.querySelector('.confirm-dialog')).toBeNull();
    expect(screen.getByText(m.text)).toBeInTheDocument();
  });

  it('keeps the record when the server rejects the delete', async () => {
    api.on('delete', ANY, reply(500, { message: 'Server says no' }));
    const view = await open();
    await view.user.click(screen.getByRole('button', { name: m.del }));
    await confirm(view);
    await waitFor(() => expect(view.container.querySelector('.confirm-dialog')).toBeNull());
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByText(m.text)).toBeInTheDocument();
  });
});

describe.each(modules.filter((m) => !['Monthly Special', 'Gallery'].includes(m.name)))('$name search', (m) => {
  it('asks the server for the typed term', async () => {
    api.on('get', m.api, listReply([m.row]));
    const { user } = renderPage(<m.Page />);
    await screen.findByText(m.text);
    await user.type(screen.getByLabelText('Search'), 'zz');
    await waitFor(() => expect(api.calls('get', m.api).at(-1).path).toContain('search=zz'));
  });
});

const paged = modules.filter((m) => ['Products', 'Gift Cards', 'Coupons', 'Services', 'Users'].includes(m.name));

describe.each(paged)('$name pagination', (m) => {
  it('loads the next page', async () => {
    api.on('get', m.api, ({ path }) => {
      const page = Number(new URLSearchParams(path.split('?')[1]).get('page'));
      return listReply([m.row], { page, limit: 10, pages: 3, totalPages: 3, total: 25 });
    });
    const { user } = renderPage(<m.Page />);
    await screen.findByText('Page 1 of 3');
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument();
    expect(api.calls('get', m.api).at(-1).path).toContain('page=2');
  });
});

describe('SEO pages specifics', () => {
  const rows = Array.from({ length: 23 }, (_, i) => ({ _id: `s${i}`, title: `Title ${i}`, path: `/p${i}`, status: 'active' }));

  it('paginates the full list in the browser', async () => {
    api.on('get', '/seo/admin/pages', listReply(rows));
    const { user } = renderPage(<SeoPages />);
    await screen.findByText('Title 0');
    expect(screen.queryByText('Title 10')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Last page' }));
    expect(screen.getByText('Title 22')).toBeInTheDocument();
    expect(screen.queryByText('Title 0')).not.toBeInTheDocument();
  });

  it.each([['server error', reply(500, {})], ['offline', networkError()]])('shows a load error on %s', async (_, response) => {
    api.on('get', '/seo/admin/pages', response);
    renderPage(<SeoPages />);
    expect(await screen.findByText('Failed to load SEO pages.')).toBeInTheDocument();
  });
});

describe('list specifics', () => {
  it('Products flags low stock only below 10', async () => {
    api.on('get', '/products', listReply([
      { _id: 'a', productName: 'Low one', qty: 9 }, { _id: 'b', productName: 'Full one', qty: 10 },
    ]));
    renderPage(<Product />);
    await screen.findByText('Low one');
    expect(screen.getAllByText('Low')).toHaveLength(1);
  });

  it('Products shortens long names and opens details', async () => {
    api.on('get', '/products', listReply([{ _id: 'a', productName: 'An extremely long product name', price: 7 }]));
    const { user } = renderPage(<Product />);
    expect(await screen.findByText('An extremely long pr...')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^View / }));
    expect(screen.getByRole('heading', { name: /Product Details/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Products' }));
    expect(screen.getByRole('heading', { name: 'Products' })).toBeInTheDocument();
  });

  it('Categories indent children under their parent', async () => {
    api.on('get', '/category', listReply([{ _id: 'p', name: 'Skin', children: [{ _id: 'c', name: 'Creams' }] }]));
    renderPage(<Category />);
    expect(await screen.findByText('Creams')).toHaveStyle({ paddingLeft: '20px' });
    expect(screen.getAllByText('Skin')).toHaveLength(2); // own row, and Creams' parent column
  });

  it('Services shows a load error when the request is rejected', async () => {
    api.on('get', '/services', reply(500, {}));
    renderPage(<Services />);
    expect(await screen.findByRole('heading', { name: 'No Services Found' })).toBeInTheDocument();
  });

  it('Users toasts when loading fails', async () => {
    api.on('get', '/users', reply(500, {}));
    renderPage(<User />);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('An error occurred during fetch data. Please try again.'));
  });

  it('Monthly Special expands a row to show its image', async () => {
    api.on('get', '/monthly-special', listReply([{ _id: 'm', month: 'April' }]));
    const { user } = renderPage(<MonthlySpecial />);
    await user.click(await screen.findByText('April', {}, wait));
    expect(screen.getByText('No image')).toBeInTheDocument();
  });

  it('Booking Policy activates one policy and deactivates the rest', async () => {
    api.on('get', '/booking-policies', listReply([
      { _id: 'a', title: 'Old', description: 'd', status: 'active' },
      { _id: 'b', title: 'New', description: 'd', status: 'inactive' },
    ]));
    api.on('put', '/booking-policies/b', { success: true });
    const { user } = renderPage(<BookingPolicy />);
    await screen.findByText('New');
    const [old, fresh] = screen.getAllByRole('switch');
    await user.click(fresh);
    await user.click(document.querySelector('.confirm-dialog .btn-add'));
    await waitFor(() => expect(fresh).toBeChecked());
    expect(old).not.toBeChecked();
    expect(api.calls('put')[0].data.status).toBe('active');
  });

  it('Booking Policy names the policy in the delete dialog', async () => {
    api.on('get', '/booking-policies', listReply([{ _id: 'a', title: 'Old', description: 'd' }]));
    const { user } = renderPage(<BookingPolicy />);
    await user.click(await screen.findByRole('button', { name: 'Delete Old' }));
    expect(screen.getByText(/delete "Old"/)).toBeInTheDocument();
  });
});

describe('Orders', () => {
  const order = {
    _id: 'abcdef123456', status: 'paid', totalAmount: 45, shippingAmount: 12, createdAt: item.createdAt,
    user: { userName: 'jane', email: 'j@x.com' }, items: [{ productName: 'Oil', qty: 1, price: 33 }],
  };
  const open = async (orders = [order]) => {
    api.on('get', '/orders', listReply(orders));
    const view = renderPage(<OrderPage />);
    await waitFor(() => expect(screen.queryByText('Loading orders...')).not.toBeInTheDocument());
    return view;
  };

  it('lists orders with a short id and formatted amount', async () => {
    await open();
    expect(screen.getByText('#ab...56')).toBeInTheDocument();
    expect(screen.getByText('$45.00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Order' })).toBeDisabled();
  });

  it.each([
    [{ guestInfo: { name: 'Sam' } }, 'Sam (guest)'],
    [{}, 'N/A'],
  ])('labels a customer without an account %#', async (who, label) => {
    await open([{ ...order, user: undefined, ...who }]);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('filters by status', async () => {
    const { user } = await open();
    await user.selectOptions(screen.getByLabelText('Filter options'), 'paid');
    await waitFor(() => expect(api.calls('get').at(-1).path).toContain('status=paid'));
  });

  it('explains an empty filtered result', async () => {
    const { user } = await open([]);
    await user.type(screen.getByLabelText('Search'), 'x');
    expect(await screen.findByText('No orders match your current search criteria.')).toBeInTheDocument();
  });

  it.each([
    [{}, '$12.00'],
    [{ coupon: { freeShippingAmount: 12 } }, '$0.00'],
    [{ shippingAmount: undefined }, '$0.00'],
  ])('shows the charged shipping in details %#', async (extra, shipping) => {
    const { user } = await open([{ ...order, ...extra }]);
    await user.click(screen.getByRole('button', { name: 'View Order' }));
    expect(screen.getByRole('row', { name: `Shipping ${shipping}` })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Orders' }));
    expect(await screen.findByRole('heading', { name: 'Orders' })).toBeInTheDocument();
  });

  it('saves a status change from the edit view', async () => {
    api.on('put', '/orders/abcdef123456', { success: true, message: 'Order updated' });
    const { user, container } = await open();
    await user.click(screen.getByRole('button', { name: 'Edit Order' }));
    await user.selectOptions(container.querySelector('[name="status"]'), 'shipped');
    await user.click(container.querySelector('button[type="submit"]'));
    await waitFor(() => expect(api.calls('put')[0]?.data.status).toBe('shipped'));
    expect(await screen.findByRole('heading', { name: 'Orders' })).toBeInTheDocument();
  });

  it('deletes an order', async () => {
    api.on('delete', ANY, { success: true, message: 'Gone' });
    const { user, container } = await open();
    await user.click(screen.getByRole('button', { name: 'Delete Order' }));
    await user.click(container.querySelector('.confirm-dialog .btn-add'));
    await waitFor(() => expect(screen.queryByText('#ab...56')).not.toBeInTheDocument());
    expect(api.calls('delete')[0].path).toBe('/orders/abcdef123456');
  });
});
