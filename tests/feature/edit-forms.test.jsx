import { screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { describe, expect, it } from 'vitest';
import CouponForm from '../../src/pages/Coupon/CouponForm';
import GalleryForm from '../../src/pages/Gallery/galleryForm';
import MonthlySpecialForm from '../../src/pages/MonthlySpecial/MonthlySpecialForm';
import ServicesForm from '../../src/pages/Services/ServicesForm';
import { api } from '../fakeApi';
import { byName, renderPage } from '../render';

const openEdit = (Page, base, state) =>
  renderPage(<Page />, { url: `${base}/7`, path: `${base}/:id`, state });
const submit = (view) => view.user.click(view.container.querySelector('form button[type="submit"]'));
const png = () => new File(['x'], 'new.png', { type: 'image/png' });
const redirected = (path) =>
  waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${path}$`)), { timeout: 3000 });

describe('Coupon edit', () => {
  it('loads and updates an existing coupon', async () => {
    api.on('get', /.*/, { success: true, data: [] });
    api.on('get', '/coupon/7', {
      success: true,
      data: { code: 'SAVE10', discountType: 'fixed', discountValue: 10, expiryDate: '2027-01-31T00:00:00Z' },
    });
    api.on('put', '/coupon/7', { success: true });
    const view = openEdit(CouponForm, '/coupon/edit');
    await waitFor(() => expect(byName(view.container, 'couponCode')).toHaveValue('SAVE10'));
    expect(byName(view.container, 'couponExpiryDate')).toHaveValue('2027-01-31');
    await submit(view);
    await waitFor(() => expect(api.calls('put')[0]?.data).toMatchObject({ code: 'SAVE10', discountValue: 10 }));
    expect(toast.success).toHaveBeenCalledWith('Coupon updated successfully!');
    await redirected('/coupon');
  });
});

describe('Service edit', () => {
  it('loads and updates an existing service, keeping its image', async () => {
    api.on('get', '/services/7', {
      success: true,
      data: { serviceName: 'waxing', serviceDescription: '<p>Smooth</p>', serviceImage: 'w.jpg' },
    });
    api.on('put', '/services/7', { success: true });
    const view = openEdit(ServicesForm, '/services/edit');
    await waitFor(() => expect(byName(view.container, 'name')).toHaveValue('waxing'));
    await submit(view);
    await waitFor(() => expect(api.calls('put')).toHaveLength(1));
    expect(api.calls('put')[0].data.has('serviceImage')).toBe(false);
    await redirected('/services');
  });
});

describe('Monthly special edit', () => {
  it('loads and updates an existing special without a new image', async () => {
    api.on('get', '/monthly-special/7', { success: true, data: { month: 'March', image: 'm.jpg' } });
    api.on('put', '/monthly-special/7', { success: true });
    const view = openEdit(MonthlySpecialForm, '/monthly-special/edit');
    await waitFor(() => expect(byName(view.container, 'month')).toHaveValue('March'));
    await submit(view);
    await waitFor(() => expect(api.calls('put')[0]?.data).toEqual({ month: 'March' }));
    await redirected('/monthly-special');
  });
});

describe('Gallery edit', () => {
  it('replaces the image', async () => {
    sessionStorage.setItem('authToken', '"t"');
    api.on('put', '/gallery/7', { success: true });
    const view = openEdit(GalleryForm, '/gallery/edit', { url: 'old.jpg' });
    await view.user.upload(byName(view.container, 'image'), png());
    await submit(view);
    await waitFor(() => expect(api.calls('put')).toHaveLength(1));
    expect(api.calls('put')[0].data.get('image').name).toBe('new.png');
    await redirected('/gallery');
  });

  it('asks for a new image before updating', async () => {
    const view = openEdit(GalleryForm, '/gallery/edit', { url: 'old.jpg' });
    await submit(view);
    expect(view.container.querySelector('.error-banner')).toHaveTextContent('Please select a new image.');
    expect(api.calls('put')).toHaveLength(0);
  });
});
