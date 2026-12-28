import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CouponForm from '../../src/pages/Coupon/CouponForm';
import GalleryForm from '../../src/pages/Gallery/galleryForm';
import GiftCard from '../../src/pages/GiftCard/giftcard';
import OrderDetails from '../../src/pages/Order/OrderDetails';
import ServicesForm from '../../src/pages/Services/ServicesForm';
import UserForm from '../../src/pages/User/UserForm';
import { api } from '../fakeApi';
import { byName, renderPage } from '../render';

const openNew = (Page, base) => renderPage(<Page />, { url: `${base}/new`, path: `${base}/:id` });
const openEdit = (Page, base) => renderPage(<Page />, { url: `${base}/7`, path: `${base}/:id` });
const submit = (view) => view.user.click(view.container.querySelector('form button[type="submit"]'));
const png = (name = 'pic.png') => new File(['x'], name, { type: 'image/png' });
const goesTo = (path) =>
  waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${path}$`)), { timeout: 3000 });
const cancel = (view) => view.user.click(screen.getByRole('button', { name: 'Cancel' }));

describe('Coupon limits and products', () => {
  const lists = () => {
    api.on('get', '/giftcards', { success: true, data: [{ _id: 'g1', productName: 'Holiday Card' }] });
    api.on('get', '/products', { success: true, data: [{ _id: 'p1', productName: 'Rose Oil' }] });
  };
  const fillRequired = async (view) => {
    await view.user.type(byName(view.container, 'couponCode'), 'SAVE10');
    await view.user.selectOptions(byName(view.container, 'discountType'), 'fixed');
    await view.user.type(byName(view.container, 'couponAmount'), '10');
    fireEvent.change(byName(view.container, 'couponExpiryDate'), { target: { value: '2027-01-31' } });
  };
  // 0 is the Products box, 1 is the Exclude Products box
  const pick = async (view, box, label) => {
    fireEvent.keyDown(view.container.querySelectorAll('input[role="combobox"]')[box], { key: 'ArrowDown' });
    const option = await waitFor(() => {
      const found = screen.getAllByRole('option').find((o) => o.textContent === label);
      expect(found).toBeDefined();
      return found;
    });
    await view.user.click(option);
  };
  const create = async (act) => {
    lists();
    api.on('post', '/coupon', { success: true });
    const view = openNew(CouponForm, '/coupon/edit');
    await fillRequired(view);
    await act(view);
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    return api.calls('post')[0].data;
  };

  it('sends the minimum and maximum spend as numbers', async () => {
    const sent = await create(async (view) => {
      await view.user.type(byName(view.container, 'minimumSpend'), '50');
      await view.user.type(byName(view.container, 'maximumSpend'), '500');
    });
    expect(sent).toMatchObject({ minOrderAmount: 50, maxOrderAmount: 500 });
  });

  it('sends both usage limits', async () => {
    const sent = await create(async (view) => {
      await view.user.type(byName(view.container, 'usageLimitPerCoupon'), '100');
      await view.user.type(byName(view.container, 'usageLimitPerUser'), '2');
    });
    expect(sent).toMatchObject({ usageLimitPerCoupon: 100, usageLimitPerUser: 2 });
  });

  it('sends the chosen and excluded products', async () => {
    const sent = await create(async (view) => {
      await pick(view, 0, 'Rose Oil');
      await pick(view, 1, 'Holiday Card');
    });
    expect(sent).toMatchObject({ products: ['p1'], excludeProducts: ['g1'] });
  });

  it('keeps every saved value, including categories, when an existing coupon is saved', async () => {
    lists();
    api.on('get', '/coupon/7', {
      success: true,
      data: {
        code: 'SAVE10', discountType: 'fixed', discountValue: 10, expiryDate: '2027-01-31',
        allowFreeShipping: true, minOrderAmount: 50, maxOrderAmount: 500,
        usageLimitPerCoupon: 100, usageLimitPerUser: 2,
        products: [{ _id: 'p1' }], excludeProducts: [{ _id: 'g1' }], categories: ['c1'], excludeCategories: ['c2'],
      },
    });
    api.on('put', '/coupon/7', { success: true });
    const view = openEdit(CouponForm, '/coupon/edit');
    await waitFor(() => expect(byName(view.container, 'minimumSpend')).toHaveValue(50));
    await submit(view);
    await waitFor(() => expect(api.calls('put')).toHaveLength(1));
    expect(api.calls('put')[0].data).toMatchObject({
      allowFreeShipping: true, minOrderAmount: 50, maxOrderAmount: 500, usageLimitPerCoupon: 100,
      usageLimitPerUser: 2, products: ['p1'], excludeProducts: ['g1'], categories: ['c1'], excludeCategories: ['c2'],
    });
  });
});

describe('User profile and settings', () => {
  const values = {
    username: 'jdoe', firstName: 'John', lastName: 'Doe', email: 'j@x.com', phone: '123', country: 'CA',
    city: 'Town', address: '1 Road', postalCode: 'A1A', password: 'secret1', confirmPassword: 'secret1',
  };

  it('uploads a profile image and sends the chosen role and status', async () => {
    api.on('post', '/users', { success: true });
    const view = openNew(UserForm, '/user/edit');
    for (const [name, value] of Object.entries(values)) {
      await view.user.type(byName(view.container, name), value);
    }
    const role = byName(view.container, 'role');
    const status = byName(view.container, 'status');
    await view.user.selectOptions(role, role.options[1]);
    await view.user.selectOptions(status, status.options[1]);
    await view.user.upload(view.container.querySelector('input[type="file"]'), png('me.png'));
    expect(screen.getByAltText('Profile Preview')).toBeInTheDocument();
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    const { data } = api.calls('post')[0];
    expect(data.get('profilePicture').name).toBe('me.png');
    expect(data.get('role')).toBe(role.options[1].value);
    expect(data.get('status')).toBe(status.options[1].value);
  });

  it('shows and hides the confirm password', async () => {
    const view = openNew(UserForm, '/user/edit');
    const input = byName(view.container, 'confirmPassword');
    const toggle = () => view.user.click(input.parentElement.querySelector('[aria-label$="password"]'));
    await toggle();
    expect(input).toHaveAttribute('type', 'text');
    expect(byName(view.container, 'password')).toHaveAttribute('type', 'password');
    await toggle();
    expect(input).toHaveAttribute('type', 'password');
  });

  it('cancels without saving', async () => {
    const view = openNew(UserForm, '/user/edit');
    await cancel(view);
    await goesTo('/user');
    expect(api.calls('post')).toHaveLength(0);
  });
});

describe('Order view screen', () => {
  const order = {
    _id: 'o1', status: 'paid', totalAmount: 45, taxAmount: 3, taxRate: 5, items: [],
    billingAddress: { firstName: 'Ann', lastName: 'Lee', address: '1 Road', city: 'Town', state: 'ON', zip: 'A1A', country: 'CA' },
    shippingAddress: { firstName: 'Bob', address1: '2 Lane', address2: 'Unit 4' },
  };
  const open = (extra) => renderPage(<OrderDetails order={{ ...order, ...extra }} onBack={vi.fn()} onEditOrder={vi.fn()} />);
  const section = (title) => within(screen.getByText(title).closest('.news-item'));
  const line = (title, label) => section(title).getByText(`${label}:`).parentElement;

  it('shows the tax rate and amount', () => {
    open();
    expect(screen.getByRole('row', { name: 'Tax (5%) $3.00' })).toBeInTheDocument();
  });

  it('shows zero tax when the order has none', () => {
    open({ taxAmount: undefined, taxRate: undefined });
    expect(screen.getByRole('row', { name: 'Tax $0.00' })).toBeInTheDocument();
  });

  it('shows the billing and shipping addresses', () => {
    open();
    expect(line('Billing Address', 'Name')).toHaveTextContent('Ann Lee');
    expect(line('Billing Address', 'ZIP')).toHaveTextContent('A1A');
    expect(line('Shipping Address', 'Name')).toHaveTextContent('Bob');
    expect(line('Shipping Address', 'Address')).toHaveTextContent('2 Lane, Unit 4');
    expect(line('Shipping Address', 'City')).toHaveTextContent('Not Provided');
  });
});

describe('Gift card view', () => {
  const open = async () => {
    api.on('get', '/giftcards', { success: true, data: [{ _id: 'g1', productName: 'Holiday Card', sku: 'G1', price: 50 }] });
    const view = renderPage(<GiftCard />);
    await view.user.click(await screen.findByRole('button', { name: 'View Holiday Card' }));
    return view;
  };

  it('shows the details and returns to the list', async () => {
    const { user } = await open();
    expect(screen.getByRole('heading', { name: 'Gift Card Details' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Gift Card ID g1' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'SKU G1' })).toBeInTheDocument();
    expect(screen.queryByText(/Product (Details|ID)|Back to Products|Edit Product/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Gift Cards' }));
    expect(screen.getByRole('heading', { name: 'Gift Cards' })).toBeInTheDocument();
  });

  it('opens the gift card edit form from the details', async () => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: 'Edit Gift Card' }));
    await goesTo('/giftCards/edit/g1');
  });
});

describe('Service button URL', () => {
  it('saves the button URL of a new service', async () => {
    api.on('post', '/services', { success: true });
    const view = openNew(ServicesForm, '/services/edit');
    await view.user.selectOptions(byName(view.container, 'name'), 'waxing');
    await view.user.type(screen.getByLabelText('Rich text editor'), 'Smooth');
    await view.user.type(byName(view.container, 'buttonUrl'), 'https://x.ca/book');
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    expect(api.calls('post')[0].data.get('buttonUrl')).toBe('https://x.ca/book');
  });

  it('loads and keeps the saved button URL', async () => {
    api.on('get', '/services/7', {
      success: true,
      data: { serviceName: 'waxing', serviceDescription: '<p>s</p>', buttonUrl: 'https://x.ca/old' },
    });
    api.on('put', '/services/7', { success: true });
    const view = openEdit(ServicesForm, '/services/edit');
    await waitFor(() => expect(byName(view.container, 'buttonUrl')).toHaveValue('https://x.ca/old'));
    await submit(view);
    await waitFor(() => expect(api.calls('put')).toHaveLength(1));
    expect(api.calls('put')[0].data.get('buttonUrl')).toBe('https://x.ca/old');
  });
});

describe('Gallery selection', () => {
  it('removes a selected image before upload', async () => {
    sessionStorage.setItem('authToken', '"t"');
    api.on('post', '/gallery/create', { success: true });
    const view = openNew(GalleryForm, '/gallery/edit');
    await view.user.upload(byName(view.container, 'image'), [png('a.png'), png('b.png')]);
    await view.user.click(screen.getAllByRole('button', { name: '×' })[0]);
    expect(screen.getAllByAltText(/^preview-/)).toHaveLength(1);
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    expect(api.calls('post')[0].data.getAll('images[]').map((f) => f.name)).toEqual(['b.png']);
  });

  it('cancels without uploading', async () => {
    const view = openNew(GalleryForm, '/gallery/edit');
    await cancel(view);
    await goesTo('/gallery');
    expect(api.calls('post')).toHaveLength(0);
  });
});
