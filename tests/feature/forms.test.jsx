import { fireEvent, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { describe, expect, it } from 'vitest';
import BookingPolicyForm from '../../src/pages/BookingPolicy/BookingPolicyForm';
import CategoryForm from '../../src/pages/Category/CategoryForm';
import CouponForm from '../../src/pages/Coupon/CouponForm';
import GalleryForm from '../../src/pages/Gallery/galleryForm';
import GiftCardForm from '../../src/pages/GiftCard/GiftCardForm';
import MonthlySpecialForm from '../../src/pages/MonthlySpecial/MonthlySpecialForm';
import ProductForm from '../../src/pages/Product/ProductForm';
import SeoForm from '../../src/pages/SEO/SeoForm';
import ServicesForm from '../../src/pages/Services/ServicesForm';
import UserForm from '../../src/pages/User/UserForm';
import { api, reply } from '../fakeApi';
import { byName, renderPage } from '../render';

const ANY = /.*/;
const emptyLists = () => api.on('get', ANY, { success: true, data: [] });
const openNew = (Page, base) => renderPage(<Page />, { url: `${base}/new`, path: `${base}/:id` });
const openEdit = (Page, base) => renderPage(<Page />, { url: `${base}/7`, path: `${base}/:id` });
const submit = (view) => view.user.click(view.container.querySelector('form button[type="submit"]'));
const banner = (view) => view.container.querySelector('.error-banner');
const png = () => new File(['x'], 'pic.png', { type: 'image/png' });
const redirected = (path) =>
  waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${path}$`)), { timeout: 3000 });

// [name, page, route, fields the empty form must complain about]
const forms = [
  ['Product', ProductForm, '/products/edit', ['Name', 'Sku', 'Price', 'Qty', 'Description']],
  ['Gift card', GiftCardForm, '/giftCards/edit', ['Name', 'Sku', 'Price', 'Qty']],
  ['Coupon', CouponForm, '/coupon/edit', ['CouponCode', 'DiscountType', 'CouponAmount', 'CouponExpiryDate']],
  ['Service', ServicesForm, '/services/edit', ['Name', 'Description']],
  ['Category', CategoryForm, '/category/edit', ['Name', 'Slug', 'Description']],
  ['Booking policy', BookingPolicyForm, '/bookingPolicy/edit', ['Title', 'Description']],
  ['Monthly special', MonthlySpecialForm, '/monthly-special/edit', ['Month', 'Image']],
  ['Gallery', GalleryForm, '/gallery/edit', ['image']],
  ['SEO', SeoForm, '/seo/edit', ['Page slug', 'Meta title', 'Meta description', 'H1 heading']],
  ['User', UserForm, '/user/edit', ['Username', 'First Name', 'Email', 'Password', 'Confirm Password', 'Postal Code']],
];

describe.each(forms)('%s form, submitted empty', (_, Page, base, required) => {
  it('lists the missing fields and saves nothing', async () => {
    emptyLists();
    const view = openNew(Page, base);
    await submit(view);
    await waitFor(() => expect(banner(view)).toBeInTheDocument());
    required.forEach((label) => expect(banner(view).textContent.toLowerCase()).toContain(label.toLowerCase()));
    expect(api.calls('post')).toHaveLength(0);
    expect(api.calls('put')).toHaveLength(0);
  });
});

describe('Booking policy form', () => {
  const fill = async (view) => {
    await view.user.type(byName(view.container, 'title'), 'Late arrivals');
    await view.user.type(screen.getByLabelText('Rich text editor'), 'Be on time');
  };

  it('creates a policy then returns to the list', async () => {
    api.on('post', '/booking-policies', { success: true });
    const view = openNew(BookingPolicyForm, '/bookingPolicy/edit');
    await fill(view);
    await submit(view);
    await waitFor(() => expect(api.calls('post')[0]?.data).toMatchObject({ title: 'Late arrivals' }));
    await redirected('/bookingPolicy');
  });

  it('shows the server message on failure and stays', async () => {
    api.on('post', '/booking-policies', reply(409, { message: 'Already exists' }));
    const view = openNew(BookingPolicyForm, '/bookingPolicy/edit');
    await fill(view);
    await submit(view);
    await waitFor(() => expect(banner(view)).toHaveTextContent('Already exists'));
    expect(screen.getByTestId('location')).toHaveTextContent('/bookingPolicy/edit/new');
  });

  it('loads and updates an existing policy', async () => {
    api.on('get', '/booking-policies/7', { success: true, data: { title: 'Old title', description: '<p>x</p>', status: 'active' } });
    api.on('put', '/booking-policies/7', { success: true });
    const view = openEdit(BookingPolicyForm, '/bookingPolicy/edit');
    await waitFor(() => expect(byName(view.container, 'title')).toHaveValue('Old title'));
    await submit(view);
    await redirected('/bookingPolicy');
  });
});

describe('Service form', () => {
  const fill = async (view) => {
    await view.user.selectOptions(byName(view.container, 'name'), 'waxing');
    await view.user.type(screen.getByLabelText('Rich text editor'), 'Smooth');
  };

  it('creates a service with multipart data', async () => {
    api.on('post', '/services', { success: true });
    const view = openNew(ServicesForm, '/services/edit');
    await fill(view);
    await view.user.upload(view.container.querySelector('input[type="file"]'), png());
    expect(screen.getByAltText('Service Preview')).toBeInTheDocument();
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    const sent = api.calls('post')[0].data;
    expect(sent.get('serviceName')).toBe('waxing');
    expect(sent.get('serviceImage').name).toBe('pic.png');
    await redirected('/services');
  });

  it('shows the server error', async () => {
    api.on('post', '/services', reply(500, { message: 'Disk full' }));
    const view = openNew(ServicesForm, '/services/edit');
    await fill(view);
    await submit(view);
    await waitFor(() => expect(banner(view)).toHaveTextContent('Disk full'));
  });
});

describe('Category form', () => {
  const fill = async (view) => {
    await view.user.type(byName(view.container, 'name'), 'Skin');
    await view.user.type(byName(view.container, 'slug'), 'skin');
    await view.user.type(screen.getByLabelText('Rich text editor'), 'Care');
  };

  it('creates a root category', async () => {
    api.on('post', '/category', { success: true });
    const view = openNew(CategoryForm, '/category/edit');
    await fill(view);
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    expect(api.calls('post')[0].data.get('slug')).toBe('skin');
    await redirected('/category');
  });

  it('offers only other root categories as parents', () => {
    api.on('get', '/category/7', { success: true, data: { name: 'Me' } });
    renderPage(<CategoryForm />, {
      url: '/category/edit/7', path: '/category/edit/:id',
      state: { allCategoryData: [{ _id: '7', name: 'Me', depth: 0 }, { _id: '8', name: 'Other', depth: 0 }, { _id: '9', name: 'Child', depth: 1 }] },
    });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['None (Root)', 'Other']);
  });

  it('cancels back to the list', async () => {
    const view = openNew(CategoryForm, '/category/edit');
    await view.user.click(screen.getByRole('button', { name: 'Cancel' }));
    await redirected('/category');
    expect(api.calls('post')).toHaveLength(0);
  });
});

describe('Coupon form', () => {
  const fill = async (view) => {
    await view.user.type(byName(view.container, 'couponCode'), 'SAVE10');
    await view.user.selectOptions(byName(view.container, 'discountType'), 'percentage');
    await view.user.type(byName(view.container, 'couponAmount'), '10');
    fireEvent.change(byName(view.container, 'couponExpiryDate'), { target: { value: '2027-01-31' } });
  };

  it('sends numbers and defaults in the payload', async () => {
    emptyLists();
    api.on('post', '/coupon', { success: true });
    const view = openNew(CouponForm, '/coupon/edit');
    await fill(view);
    await view.user.click(byName(view.container, 'allowFreeShiping'));
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    expect(api.calls('post')[0].data).toMatchObject({
      code: 'SAVE10', discountType: 'percentage', discountValue: 10, allowFreeShipping: true,
      expiryDate: '2027-01-31', minOrderAmount: 0, maxOrderAmount: null, usageLimitPerCoupon: null,
    });
    await redirected('/coupon');
  });

  it('shows a duplicate code error', async () => {
    emptyLists();
    api.on('post', '/coupon', reply(409, { message: 'Code already used' }));
    const view = openNew(CouponForm, '/coupon/edit');
    await fill(view);
    await submit(view);
    await waitFor(() => expect(banner(view)).toHaveTextContent('Code already used'));
  });
});

describe('Monthly special form', () => {
  it('asks only for the image once a month is chosen', async () => {
    const view = openNew(MonthlySpecialForm, '/monthly-special/edit');
    await view.user.selectOptions(byName(view.container, 'month'), view.container.querySelectorAll('[name="month"] option')[1]);
    await submit(view);
    expect(banner(view)).toHaveTextContent('Please fill the required field: Image');
  });

  it('creates a special', async () => {
    api.on('post', '/monthly-special', { success: true });
    const view = openNew(MonthlySpecialForm, '/monthly-special/edit');
    await view.user.selectOptions(byName(view.container, 'month'), view.container.querySelectorAll('[name="month"] option')[1]);
    await view.user.upload(byName(view.container, 'image'), png());
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    await redirected('/monthly-special');
  });
});

describe('Gallery form', () => {
  it('uploads several images as images[]', async () => {
    sessionStorage.setItem('authToken', '"t"');
    api.on('post', '/gallery/create', { success: true });
    const view = openNew(GalleryForm, '/gallery/edit');
    await view.user.upload(byName(view.container, 'image'), [png(), png()]);
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    expect(api.calls('post')[0].data.getAll('images[]')).toHaveLength(2);
    await redirected('/gallery');
  });

  it.each([
    ['a text file', new File(['x'], 'a.txt', { type: 'text/plain' })],
    ['a file over the size limit', Object.defineProperty(png(), 'size', { value: 50 * 1024 * 1024 })],
  ])('rejects %s', async (_, file) => {
    const view = openNew(GalleryForm, '/gallery/edit');
    fireEvent.change(byName(view.container, 'image'), { target: { files: [file] } });
    await submit(view);
    expect(api.calls('post')).toHaveLength(0);
    expect(banner(view)).toBeInTheDocument();
  });
});

describe('SEO form', () => {
  const fill = async (view) => {
    for (const name of ['slug', 'title', 'description', 'h1']) {
      await view.user.type(byName(view.container, name), 'value');
    }
  };

  it('creates a page with parsed JSON fields', async () => {
    api.on('post', '/seo/admin/pages', { success: true });
    const view = openNew(SeoForm, '/seo/edit');
    await fill(view);
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    expect(api.calls('post')[0].data).toMatchObject({ slug: 'value', status: 'active', sections: [], faqs: [], jsonLd: {} });
    await redirected('/seo');
  });

  it.each([[0, 'Sections'], [1, 'FAQs'], [2, 'JSON-LD']])('rejects invalid JSON in box %i', async (index, label) => {
    const view = openNew(SeoForm, '/seo/edit');
    await fill(view);
    const boxes = view.container.querySelectorAll('textarea:not([name])');
    fireEvent.change(boxes[index], { target: { value: '{oops' } });
    await submit(view);
    expect(banner(view)).toHaveTextContent(`${label} must be valid JSON`);
    expect(api.calls('post')).toHaveLength(0);
  });

  it('loads and updates an existing page', async () => {
    api.on('get', '/seo/admin/pages/7', {
      success: true,
      data: { slug: 's', path: '/p', canonicalUrl: 'https://x.ca/', title: 'Loaded', description: 'd', h1: 'h' },
    });
    api.on('put', '/seo/admin/pages/7', { success: true });
    const view = openEdit(SeoForm, '/seo/edit');
    await waitFor(() => expect(byName(view.container, 'title')).toHaveValue('Loaded'));
    await submit(view);
    await redirected('/seo');
  });
});

describe('User form', () => {
  const values = {
    username: 'jdoe', firstName: 'John', lastName: 'Doe', email: 'j@x.com', phone: '123', country: 'CA',
    city: 'Town', address: '1 Road', postalCode: 'A1A', password: 'secret1', confirmPassword: 'secret1',
  };
  const fill = async (view, overrides = {}) => {
    for (const [name, value] of Object.entries({ ...values, ...overrides })) {
      await view.user.type(byName(view.container, name), value);
    }
  };

  it('creates a user', async () => {
    api.on('post', '/users', { success: true });
    const view = openNew(UserForm, '/user/edit');
    await fill(view);
    await submit(view);
    await waitFor(() => expect(api.calls('post')).toHaveLength(1));
    expect(api.calls('post')[0].data.get('name')).toBe('John Doe');
    await redirected('/user');
  });

  it('rejects mismatched passwords', async () => {
    const view = openNew(UserForm, '/user/edit');
    await fill(view, { confirmPassword: 'other' });
    await submit(view);
    expect(banner(view)).toHaveTextContent('Password and Confirm Password do not match.');
    expect(api.calls('post')).toHaveLength(0);
  });

  it('toggles password visibility', async () => {
    const view = openNew(UserForm, '/user/edit');
    expect(byName(view.container, 'password')).toHaveAttribute('type', 'password');
    await view.user.click(view.container.querySelector('[aria-label="Show password"]'));
    expect(byName(view.container, 'password')).toHaveAttribute('type', 'text');
  });

  it('lists the fields the server says are missing', async () => {
    api.on('post', '/users', reply(400, { message: 'All fields are required', missingFields: ['phone'] }));
    const view = openNew(UserForm, '/user/edit');
    await fill(view);
    await submit(view);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('All fields are required: phone'));
  });

  it('locks username and email, and hides passwords, when editing', async () => {
    api.on('get', '/users/7', { success: true, data: { userName: 'jdoe', email: 'j@x.com' } });
    const view = openEdit(UserForm, '/user/edit');
    await waitFor(() => expect(byName(view.container, 'username')).toHaveValue('jdoe'));
    expect(byName(view.container, 'username')).toBeDisabled();
    expect(byName(view.container, 'email')).toBeDisabled();
    expect(byName(view.container, 'password')).toBeNull();
  });
});
