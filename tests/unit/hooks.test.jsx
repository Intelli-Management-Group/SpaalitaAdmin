import { act, renderHook } from '@testing-library/react';
import { toast } from 'react-toastify';
import { describe, expect, it, vi } from 'vitest';
import useForm from '../../src/hooks/useForm';
import useOrder from '../../src/hooks/useOrder';

const submitEvent = () => ({ preventDefault: vi.fn() });
const change = (name, value, extra = {}) => ({ target: { name, value, ...extra } });

describe('useForm', () => {
  const setup = (options = {}) => {
    const onSubmit = vi.fn();
    const initialForm = { name: '', description: '', active: false, newImages: [], imagePreviews: [] };
    const hook = renderHook(() => useForm({ initialForm, fields: ['name', 'description'], onSubmit, ...options }));
    return { ...hook, onSubmit };
  };

  it('tracks text and checkbox changes', () => {
    const { result } = setup();
    act(() => result.current.handleChange(change('name', 'Oil')));
    act(() => result.current.handleChange(change('active', 'on', { type: 'checkbox', checked: true })));
    expect(result.current.form).toMatchObject({ name: 'Oil', active: true });
  });

  it('blocks submit and lists missing fields', async () => {
    const { result, onSubmit } = setup();
    await act(() => result.current.handleSubmit(submitEvent()));
    expect(result.current.error).toBe('Please fill the required fields: Name, Description');
    expect(result.current.fieldErrors).toEqual(['name', 'description']);
    expect(result.current.loading).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('clears a field error and message once edited', async () => {
    const { result } = setup();
    await act(() => result.current.handleSubmit(submitEvent()));
    act(() => result.current.handleChange(change('name', 'x')));
    expect(result.current.fieldErrors).toEqual(['description']);
    act(() => result.current.handleDescriptionChange('text'));
    expect(result.current.fieldErrors).toEqual([]);
    expect(result.current.error).toBe('');
  });

  it('submits a valid form', async () => {
    const { result, onSubmit } = setup();
    act(() => result.current.handleChange(change('name', 'Oil')));
    act(() => result.current.handleDescriptionChange('Nice'));
    const event = submitEvent();
    await act(() => result.current.handleSubmit(event));
    expect(event.preventDefault).toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Oil', description: 'Nice' }), expect.any(Object));
  });

  it('appends selected images with previews', () => {
    const { result } = setup();
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    act(() => result.current.handleImageChange({ target: { files: [file] } }));
    expect(result.current.form.newImages).toEqual([file]);
    expect(result.current.form.imagePreviews).toEqual(['blob:preview']);
  });

  it('loads the matching item in edit mode', () => {
    const data = [{ id: '1', name: 'A', value: 5, qty: 0, image: 'a.png' }];
    const { result } = setup({ isEdit: true, id: '1', data });
    expect(result.current.form).toMatchObject({ name: 'A', value: '5', qty: '0' });
    expect(result.current.imagePreview).toBe('a.png');
  });

  it('keeps the initial form when the id is unknown', () => {
    const { result } = setup({ isEdit: true, id: '9', data: [{ id: '1', name: 'A' }] });
    expect(result.current.form.name).toBe('');
  });
});

describe('useOrder', () => {
  const valid = {
    customerName: 'Jane',
    items: [{ name: 'Oil', price: '10', quantity: '3' }],
    billingAddress: { address: '1 Road', email: 'j@x.com', phone: '123' },
    shippingPrice: 5,
  };

  it('computes statistics', () => {
    const orders = [
      { status: 'pending' }, { status: 'delivered', totalAmount: '10' },
      { status: 'completed', total: 5 }, { status: 'cancelled', total: 100 },
    ];
    const { result } = renderHook(() => useOrder(orders));
    expect(result.current.orderStats).toEqual({
      totalOrders: 4, pendingOrders: 1, completedOrders: 2, cancelledOrders: 1, totalRevenue: 15,
    });
  });

  it('creates an order with a calculated total', async () => {
    const { result } = renderHook(() => useOrder());
    await act(() => result.current.createOrder(valid));
    expect(result.current.orders).toHaveLength(1);
    expect(result.current.orders[0].total).toBe(35);
    expect(toast.success).toHaveBeenCalledWith('Order created successfully!');
  });

  it('rejects an invalid order', async () => {
    const { result } = renderHook(() => useOrder());
    let response;
    await act(async () => { response = await result.current.createOrder({}); });
    expect(response.success).toBe(false);
    expect(Object.keys(response.errors)).toEqual(['customerName', 'items', 'billingAddress', 'email', 'phone']);
    expect(result.current.orders).toHaveLength(0);
  });

  it('updates, finds and deletes an order', async () => {
    const { result } = renderHook(() => useOrder([{ ...valid, id: 1 }]));
    await act(() => result.current.updateOrder(1, { ...valid, customerName: 'New' }));
    expect(result.current.getOrderById(1).customerName).toBe('New');
    await act(() => result.current.deleteOrder(1));
    expect(result.current.orders).toEqual([]);
  });

  it.each([
    ['jane', '', null, 1], ['OIL', '', null, 1], ['42', '', null, 1], ['zzz', '', null, 0],
    ['', 'pending', null, 1], ['', 'paid', null, 0],
    ['', '', { start: '2026-01-01', end: '2026-12-31' }, 1],
    ['', '', { start: '2027-01-01', end: '2027-12-31' }, 0],
  ])('filterOrders(%j, %j) %#', (term, status, range, count) => {
    const orders = [{ ...valid, id: 42, status: 'pending', createdAt: '2026-05-01' }];
    const { result } = renderHook(() => useOrder(orders));
    expect(result.current.filterOrders(term, status, range)).toHaveLength(count);
  });

  it('counts a new order as pending', async () => {
    const { result } = renderHook(() => useOrder());
    await act(() => result.current.createOrder(valid));
    expect(result.current.orderStats.pendingOrders).toBe(1);
  });
});
