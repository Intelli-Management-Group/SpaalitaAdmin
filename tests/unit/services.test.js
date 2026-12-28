import { describe, expect, it } from 'vitest';
import * as booking from '../../src/services/bookingPolicyService';
import * as category from '../../src/services/categoryServices';
import * as coupon from '../../src/services/couponServices';
import * as gallery from '../../src/services/galleryServices';
import * as giftCard from '../../src/services/giftCardServices';
import * as monthly from '../../src/services/monthlySpecialService';
import * as product from '../../src/services/productService';
import * as service from '../../src/services/services';
import * as seo from '../../src/services/seoService';
import * as shipping from '../../src/services/shippingService';
import AuthService from '../../src/services/authService';
import DashboardService from '../../src/services/dashBordServices';
import OrderService from '../../src/services/orderService';
import UserService from '../../src/services/userService';
import { api, calls, networkError, reply } from '../fakeApi';

const form = () => new FormData();
const ANY = /.*/;

// [name, call, method, path]
const endpoints = [
  ['createBookingPolicy', () => booking.createBookingPolicy('t', {}), 'post', '/booking-policies'],
  ['updateBookingPolicy', () => booking.updateBookingPolicy('1', 't', {}), 'put', '/booking-policies/1'],
  ['getAllBookingPolicy', () => booking.getAllBookingPolicy(2, 10, 'a b'), 'get', '/booking-policies?page=2&limit=10&search=a%20b'],
  ['getBookingPolicyById', () => booking.getBookingPolicyById('1', 't'), 'get', '/booking-policies/1'],
  ['deleteBookingPolicy', () => booking.deleteBookingPolicy('1', 't'), 'delete', '/booking-policies/1'],

  ['createCategory', () => category.createCategory('t', form()), 'post', '/category'],
  ['updateCategory', () => category.updateCategory('1', 't', form()), 'put', '/category/1'],
  ['getCategorys', () => category.getCategorys(), 'get', '/category?page=1&limit=1000'],
  ['getCategoryById', () => category.getCategoryById('1'), 'get', '/category/1'],
  ['deleteCategory', () => category.deleteCategory('1', 't'), 'delete', '/category/1'],

  ['createCoupon', () => coupon.createCoupon('t', {}), 'post', '/coupon'],
  ['updateCoupon', () => coupon.updateCoupon('1', 't', {}), 'put', '/coupon/1'],
  ['getAllCoupons', () => coupon.getAllCoupons(1, 10, 'SAVE&5'), 'get', '/coupon?page=1&limit=10&search=SAVE%265'],
  ['getCouponById', () => coupon.getCouponById('1', 't'), 'get', '/coupon/1'],
  ['deleteCoupon', () => coupon.deleteCoupon('1', 't'), 'delete', '/coupon/1'],

  ['createGiftCard', () => giftCard.createGiftCard('t', form()), 'post', '/giftcards'],
  ['updateGiftCard', () => giftCard.updateGiftCard('1', 't', form()), 'put', '/giftcards/1'],
  ['getGiftCards', () => giftCard.getGiftCards(), 'get', '/giftcards?page=1&limit=1000'],
  ['getGiftCardById', () => giftCard.getGiftCardById('1', 't'), 'get', '/giftcards/1'],
  ['deleteGiftCard', () => giftCard.deleteGiftCard('1', 't'), 'delete', '/giftcards/1'],

  ['createProduct', () => product.createProduct('t', form()), 'post', '/products'],
  ['updateProduct', () => product.updateProduct('1', 't', form()), 'put', '/products/1'],
  ['getProducts', () => product.getProducts(), 'get', '/products?page=1&limit=1000'],
  ['getProductById', () => product.getProductById('1', 't'), 'get', '/products/1'],
  ['deleteProduct', () => product.deleteProduct('1', 't'), 'delete', '/products/1'],

  ['createService', () => service.createService('t', form()), 'post', '/services'],
  ['updateService', () => service.updateService('1', 't', {}), 'put', '/services/1'],
  ['getAllServices', () => service.getAllServices(3, 10, ''), 'get', '/services?page=3&limit=10'],
  ['getServiceById', () => service.getServiceById('1', 't'), 'get', '/services/1'],
  ['deleteServices', () => service.deleteServices('1', 't'), 'delete', '/services/1'],

  ['createMonthlySpecial', () => monthly.createMonthlySpecial('t', {}), 'post', '/monthly-special'],
  ['updateMonthlySpecial', () => monthly.updateMonthlySpecial('1', 't', {}), 'put', '/monthly-special/1'],
  ['getAllMonthlySpecial', () => monthly.getAllMonthlySpecial(1, 100, ''), 'get', '/monthly-special?page=1&limit=100'],
  ['getMonthlySpecilById', () => monthly.getMonthlySpecilById('1', 't'), 'get', '/monthly-special/1'],
  ['deleteMonthlySpecial', () => monthly.deleteMonthlySpecial('1', 't'), 'delete', '/monthly-special/1'],

  ['getAllSeoPages', () => seo.getAllSeoPages(), 'get', '/seo/admin/pages'],
  ['getAllSeoPages (search)', () => seo.getAllSeoPages('a/b'), 'get', '/seo/admin/pages?search=a%2Fb'],
  ['getSeoPageById', () => seo.getSeoPageById('1'), 'get', '/seo/admin/pages/1'],
  ['createSeoPage', () => seo.createSeoPage({}), 'post', '/seo/admin/pages'],
  ['updateSeoPage', () => seo.updateSeoPage('1', {}), 'put', '/seo/admin/pages/1'],
  ['deleteSeoPage', () => seo.deleteSeoPage('1'), 'delete', '/seo/admin/pages/1'],

  ['createGallery', () => gallery.createGallery(form(), 't'), 'post', '/gallery/create'],
  ['updateGallery', () => gallery.updateGallery('1', form(), 't'), 'put', '/gallery/1'],
  ['deleteGallery', () => gallery.deleteGallery('1', 't'), 'delete', '/gallery/1'],

  ['getShippingSettings', () => shipping.getShippingSettings(), 'get', '/shipping'],
  ['updateShippingSettings', () => shipping.updateShippingSettings(5), 'put', '/shipping'],
];

describe.each(endpoints)('%s', (_, call, method, path) => {
  it(`calls ${method.toUpperCase()} ${path}`, async () => {
    api.on(method, ANY, { success: true });
    await expect(call()).resolves.toMatchObject({ success: true });
    expect(calls).toHaveLength(1);
    expect([calls[0].method, calls[0].path]).toEqual([method, path]);
  });

  it('returns a failure with the API message instead of throwing', async () => {
    api.on(method, ANY, reply(422, { message: 'Nope' }));
    const result = await call();
    expect(result.success).toBe(false);
    expect(result.error ?? result.message).toBe('Nope');
  });

  it('returns a failure when offline', async () => {
    api.on(method, ANY, networkError());
    await expect(call()).resolves.toMatchObject({ success: false });
  });
});

describe('gallery date search', () => {
  it.each([
    ['01-02-2026', '/gallery?date=01-02-2026'],
    ['  01-02-2026 ', '/gallery?date=01-02-2026'],
    ['01-02', '/gallery'],
    ['2026-02-01', '/gallery'],
    ['', '/gallery'],
    [undefined, '/gallery'],
  ])('%j -> %s', async (term, path) => {
    api.on('get', ANY, { data: [] });
    await gallery.getAllGallery(term);
    expect(calls[0].path).toBe(path);
  });
});

describe('services that throw on failure', () => {
  it.each([
    ['adminLogin', () => AuthService.adminLogin({}), 'post', '/admin/login'],
    ['adminLogout', () => AuthService.adminLogout(), 'post', '/admin/logout'],
    ['getDashboardStats', () => DashboardService.getDashboardStats(), 'get', '/dashboard'],
    ['getOrderList', () => OrderService.getOrderList('t', 1, 10, 'jo', 'paid'), 'get', '/orders?page=1&limit=10&search=jo&status=paid'],
    ['UpdateOrder', () => OrderService.UpdateOrder('t', {}, '7'), 'put', '/orders/7'],
    ['DeleteOrder', () => OrderService.DeleteOrder('t', '7'), 'delete', '/orders/7'],
    ['getUserList', () => UserService.getUserList('t', 1, 10, ''), 'get', '/users?page=1&limit=10'],
    ['createUser', () => UserService.createUser('t', form()), 'post', '/users'],
    ['updateUser', () => UserService.updateUser('t', form(), '7'), 'put', '/users/7'],
    ['getUserById', () => UserService.getUserById('t', '7'), 'get', '/users/7'],
    ['delete user', () => UserService.DeleteOrder('t', '7'), 'delete', '/users/7'],
  ])('%s', async (_, call, method, path) => {
    api.on(method, ANY, { success: true });
    await call();
    expect(calls[0].path).toBe(path);
    api.on(method, ANY, reply(500, {}));
    await expect(call()).rejects.toBeTruthy();
  });
});
