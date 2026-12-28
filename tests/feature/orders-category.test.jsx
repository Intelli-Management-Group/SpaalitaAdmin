import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'react-toastify';
import { describe, expect, it, vi } from 'vitest';
import Category from '../../src/pages/Category/Category';
import OrderForm from '../../src/pages/Order/OrderForm';
import OrderPage from '../../src/pages/Order/OrderPage';
import ProductDetails from '../../src/pages/Product/ProductDetails';
import { api, networkError, reply } from '../fakeApi';
import { field, renderPage } from '../render';

const order = {
  _id: 'abcdef123456', status: 'paid', totalAmount: 45, shippingAmount: 12, taxAmount: 3, taxRate: 5,
  paymentOption: 'visa', createdAt: '2026-03-15T12:30:00Z', user: { userName: 'jane' },
  items: [{ name: 'Oil', qty: 2, price: 15, image: 'oil.jpg' }],
};

describe('Order edit form', () => {
  const open = (extra = {}) => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    const view = renderPage(<OrderForm order={{ ...order, ...extra }} onSave={onSave} onCancel={onCancel} />);
    const update = () => view.user.click(screen.getByRole('button', { name: 'Update' }));
    return { ...view, onSave, onCancel, update };
  };

  it('shows the item, shipping and tax amounts', () => {
    open();
    expect(screen.getByText('Oil')).toBeInTheDocument();
    expect(screen.getAllByText('$30.00')).toHaveLength(2); // line total and subtotal
    expect(screen.getByText('$12.00')).toBeInTheDocument();
    expect(screen.getByText('Tax (5%)')).toBeInTheDocument();
    expect(screen.getByText('$3.00')).toBeInTheDocument();
    expect(screen.getByText(/Payment via Credit \/ Debit Card \(visa\)/)).toBeInTheDocument();
  });

  it('says when no address is set', () => {
    open();
    expect(screen.getByText('No billing address set.')).toBeInTheDocument();
    expect(screen.getByText('No shipping address set.')).toBeInTheDocument();
  });

  it.each([
    ['Billing', 'billingAddress'],
    ['Shipping', 'shippingAddress'],
  ])('edits and saves every %s address field', async (title, key) => {
    api.on('put', '/orders/abcdef123456', { success: true, message: 'Order updated' });
    const view = open();
    await view.user.click(screen.getByTitle(`Edit ${title} Address`));
    const values = {
      'First Name': 'Ann', 'Last Name': 'Lee', Address: '1 Road', City: 'Town', ZIP: 'A1A',
      Country: 'CA', State: 'ON', 'Email Address': 'a@x.com', Phone: '555',
    };
    for (const [label, value] of Object.entries(values)) {
      await view.user.type(field(view.container, label), value);
    }
    await view.user.click(screen.getByTitle(`Edit ${title} Address`));
    expect(screen.getByText('555')).toBeInTheDocument();
    await view.update();
    await waitFor(() => expect(api.calls('put')).toHaveLength(1));
    expect(api.calls('put')[0].data[key]).toEqual({
      firstName: 'Ann', lastName: 'Lee', address: '1 Road', city: 'Town', zip: 'A1A',
      country: 'CA', state: 'ON', email: 'a@x.com', phone: '555',
    });
  });

  it('changes the order date and time', async () => {
    api.on('put', '/orders/abcdef123456', { success: true });
    const view = open();
    fireEvent.change(view.container.querySelector('input[type="date"]'), { target: { value: '2026-04-01' } });
    fireEvent.change(view.container.querySelector('input[type="time"]'), { target: { value: '09:45' } });
    await view.update();
    await waitFor(() => expect(api.calls('put')[0]?.data.createdAt).toBe('2026-04-01T09:45:00Z'));
    expect(view.onSave).toHaveBeenCalled();
  });

  it('keeps the form open when the server does not confirm', async () => {
    api.on('put', '/orders/abcdef123456', { success: false });
    const view = open();
    await view.update();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Please try again.'));
    expect(view.onSave).not.toHaveBeenCalled();
  });

  it('shows the server message when the update fails', async () => {
    api.on('put', '/orders/abcdef123456', reply(500, { message: 'Order is locked' }));
    const view = open();
    await view.update();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Order is locked'));
    expect(view.onSave).not.toHaveBeenCalled();
  });

  it('cancels without saving', async () => {
    const view = open();
    await view.user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(view.onCancel).toHaveBeenCalled();
    expect(api.calls('put')).toHaveLength(0);
  });
});

describe('Order list', () => {
  const open = async (response) => {
    api.on('get', '/orders', response);
    const view = renderPage(<OrderPage />);
    await waitFor(() => expect(screen.queryByText('Loading orders...')).not.toBeInTheDocument());
    return view;
  };

  it('explains that there are no orders yet', async () => {
    await open({ success: true, data: [] });
    expect(screen.getByText(/No orders have been created yet/)).toBeInTheDocument();
  });

  it.each([
    ['an unsuccessful reply', { success: false }, 'Please try again.'],
    ['a network failure', networkError(), 'An error occurred during fetch Data. Please try again.'],
  ])('reports %s', async (_, response, message) => {
    await open(response);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
  });

  it('requests the next page', async () => {
    const view = await open({ success: true, data: [order], pagination: { totalPages: 3, total: 25 } });
    await view.user.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(api.calls('get').at(-1).path).toContain('page=2'));
  });

  it('keeps the order when delete is cancelled', async () => {
    const view = await open({ success: true, data: [order] });
    await view.user.click(screen.getByRole('button', { name: 'Delete Order' }));
    await view.user.click(within(view.container.querySelector('.confirm-dialog')).getByRole('button', { name: 'Cancel' }));
    expect(api.calls('delete')).toHaveLength(0);
    expect(screen.getByText('#ab...56')).toBeInTheDocument();
  });

  it.each([
    ['rejects', reply(500, {})],
    ['does not confirm', { success: false }],
  ])('keeps the order when the server %s the delete', async (_, response) => {
    api.on('delete', /.*/, response);
    const view = await open({ success: true, data: [order] });
    await view.user.click(screen.getByRole('button', { name: 'Delete Order' }));
    await view.user.click(view.container.querySelector('.confirm-dialog .btn-add'));
    await waitFor(() => expect(view.container.querySelector('.confirm-dialog')).toBeNull());
    expect(screen.getByText('#ab...56')).toBeInTheDocument();
  });
});

describe('Category list actions', () => {
  const rows = [{ _id: 'p', name: 'Skin', slug: 'skin' }];
  const open = async (data = rows, pagination) => {
    api.on('get', '/category', { success: true, data, pagination });
    const view = renderPage(<Category />);
    if (data.length) await screen.findByText('skin');
    return view;
  };
  const askDelete = (view) => view.user.click(view.container.querySelector('table button.delete'));
  const confirm = (view) =>
    view.user.click(within(view.container.querySelector('.confirm-dialog')).getByRole('button', { name: 'Delete' }));

  it('shows an empty state', async () => {
    await open([]);
    expect(await screen.findByRole('heading', { name: 'No Categories Found' })).toBeInTheDocument();
  });

  it('opens the edit form', async () => {
    const view = await open();
    await view.user.click(view.container.querySelector('table button.edit'));
    expect(screen.getByTestId('location')).toHaveTextContent('/category/edit/p');
  });

  it('opens the add form', async () => {
    const view = await open();
    await view.user.click(screen.getByRole('button', { name: 'Add Category' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/category/edit/new');
  });

  it('searches on the server', async () => {
    const view = await open();
    await view.user.type(screen.getByLabelText('Search'), 'sk');
    await waitFor(() => expect(api.calls('get').at(-1).path).toContain('search=sk'));
  });

  it('requests the next page', async () => {
    const view = await open(rows, { page: 1, limit: 10, pages: 3, total: 25 });
    await view.user.click(await screen.findByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(api.calls('get').some((c) => c.path.includes('page=2'))).toBe(true));
  });

  it('deletes after confirmation', async () => {
    api.on('delete', '/category/p', { success: true });
    const view = await open();
    await askDelete(view);
    expect(screen.getByText(/delete "Skin"/)).toBeInTheDocument();
    await confirm(view);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Category deleted successfully!'));
  });

  it('reports a rejected delete', async () => {
    api.on('delete', '/category/p', reply(500, {}));
    const view = await open();
    await askDelete(view);
    await confirm(view);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Failed to delete category'));
  });
});

describe('Product details', () => {
  const product = {
    id: 'p1', name: 'Rose Oil', sku: 'R1', price: 12, qty: 3, images: ['a.jpg', 'b.jpg'],
    description: '<p>Soft <b>skin</b></p>', createdAt: '2026-03-15T12:00:00', updatedAt: '2026-04-01T12:00:00',
  };

  it('shows every field, with HTML removed from the description', async () => {
    const onEdit = vi.fn();
    const { user } = renderPage(<ProductDetails product={product} onBack={vi.fn()} onEditProduct={onEdit} />);
    expect(screen.getByRole('row', { name: 'SKU R1' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Description Soft skin' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Created At 15-Mar-2026' })).toBeInTheDocument();
    expect(screen.getAllByAltText(/^Product Rose Oil/)).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Edit Product' }));
    expect(onEdit).toHaveBeenCalledWith('p1');
  });

  it('shows a placeholder when there is no image', () => {
    renderPage(<ProductDetails product={{ id: 'p1' }} onBack={vi.fn()} />);
    expect(screen.getByAltText('Not found')).toBeInTheDocument();
  });

  it('says when the product does not exist', async () => {
    const onBack = vi.fn();
    const { user } = renderPage(<ProductDetails onBack={onBack} />);
    await user.click(screen.getByRole('button', { name: 'Back to Products' }));
    expect(onBack).toHaveBeenCalled();
  });
});
