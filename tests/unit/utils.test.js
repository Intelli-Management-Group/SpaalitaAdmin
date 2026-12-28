import { describe, expect, it } from 'vitest';
import { mediaUrl } from '../../src/utils/mediaUrl';
import { reportMissing, markFieldError } from '../../src/utils/fieldErrors';
import {
  calculateOrderTotals, formatCurrency, formatDate, sanitizeInput,
  validateField, validateOrder, validateStatusTransition,
} from '../../src/utils/orderUtils';

const ORIGIN = 'http://api.test';

describe('mediaUrl', () => {
  it.each([undefined, null, '', 42, {}])('returns "" for %s', (value) => {
    expect(mediaUrl(value)).toBe('');
  });

  it.each(['http://x.com/a.jpg', 'HTTPS://x.com/a.jpg', 'data:image/png;base64,AA', 'blob:123'])(
    'leaves %s unchanged', (url) => expect(mediaUrl(url, 'products')).toBe(url));

  it.each([
    ['/uploads/a.jpg', '', `${ORIGIN}/uploads/a.jpg`],
    ['uploads/a.jpg', '', `${ORIGIN}/uploads/a.jpg`],
    ['userProfile/a.jpg', 'products', `${ORIGIN}/uploads/userProfile/a.jpg`],
    ['a.jpg', 'products', `${ORIGIN}/uploads/products/a.jpg`],
    ['a.jpg', '', `${ORIGIN}/uploads/a.jpg`],
  ])('resolves %s (folder "%s")', (src, folder, expected) => {
    expect(mediaUrl(src, folder)).toBe(expected);
  });
});

describe('field errors', () => {
  const mount = () => {
    document.body.innerHTML = `
      <form>
        <input name="title" required />
        <input name="slug" />
        <div class="ql-container"><textarea></textarea></div>
      </form>`;
    return {
      title: document.querySelector('[name="title"]'),
      slug: document.querySelector('[name="slug"]'),
      editor: document.querySelector('.ql-container'),
    };
  };

  it('returns an empty message when nothing is missing', () => {
    expect(reportMissing([])).toBe('');
  });

  it('names one missing field and marks it', () => {
    const { title, slug } = mount();
    expect(reportMissing([{ name: 'title', label: 'Title' }])).toBe('Please fill the required field: Title');
    expect(title).toHaveClass('field-error');
    expect(slug).not.toHaveClass('field-error');
  });

  it('pluralises and marks editors', () => {
    const { editor } = mount();
    const message = reportMissing([{ name: 'title', label: 'Title' }, { label: 'Description', editor: true }]);
    expect(message).toBe('Please fill the required fields: Title, Description');
    expect(editor).toHaveClass('field-error');
  });

  it.each(['input', 'change'])('clears the red border on %s', (type) => {
    const { slug } = mount();
    markFieldError('slug');
    slug.dispatchEvent(new Event(type, { bubbles: true }));
    expect(slug).not.toHaveClass('field-error');
  });

  it('clears the editor border when typing inside it', () => {
    const { editor } = mount();
    reportMissing([{ label: 'Description', editor: true }]);
    editor.querySelector('textarea').dispatchEvent(new Event('input', { bubbles: true }));
    expect(editor).not.toHaveClass('field-error');
  });

  it('marks fields that fail the native required check', () => {
    const { title } = mount();
    title.checkValidity();
    expect(title).toHaveClass('field-error');
  });
});

describe('validateField', () => {
  it('accepts fields without rules', () => {
    expect(validateField('unknown', '')).toEqual({ isValid: true, error: null });
  });

  it.each(['', '   ', null, undefined])('requires a customer name (%j)', (value) => {
    expect(validateField('customerName', value)).toEqual({ isValid: false, error: 'This field is required' });
  });

  it('allows an empty optional field', () => {
    expect(validateField('customerPhone', '').isValid).toBe(true);
  });

  it.each([['a', 'Value is too short'], ['a'.repeat(101), 'Value is too long']])(
    'checks name length', (value, error) => {
      expect(validateField('customerName', value).error).toBe(error);
    });

  it.each(['a@b.co', 'first.last+tag@sub.domain.org'])('accepts email %s', (email) => {
    expect(validateField('customerEmail', email).isValid).toBe(true);
  });

  it.each(['plain', 'a@b', 'a @b.com', '@b.com'])('rejects email %s', (email) => {
    expect(validateField('customerEmail', email).error).toBe('Please enter a valid email address');
  });
});

describe('validateOrder', () => {
  const address = { firstName: 'Jane', lastName: 'Doe', address: '1 Road', city: 'Town', email: 'j@x.com', phone: '1234567890' };
  const order = { customerName: 'Jane Doe', items: [{ name: 'Oil', price: '10', quantity: '2' }] };

  it('accepts a complete order', () => {
    expect(validateOrder({ ...order, billingAddress: address })).toEqual({ isValid: true, errors: {} });
  });

  it('requires items', () => {
    expect(validateOrder({ ...order, items: [] }).errors.items).toBe('At least one item is required');
  });

  it('reports each bad item property', () => {
    const { errors } = validateOrder({ ...order, items: [{ name: ' ', price: '0', quantity: -1 }] });
    expect(Object.keys(errors)).toEqual(['item_0_name', 'item_0_price', 'item_0_quantity']);
  });

  it('validates a separate shipping address', () => {
    const { errors } = validateOrder({ ...order, shippingAddress: {} });
    expect(Object.keys(errors)).toEqual(['shipping_firstName', 'shipping_lastName', 'shipping_address', 'shipping_city']);
  });
});

describe('validateStatusTransition', () => {
  it.each([
    ['pending', 'processing'], ['pending', 'cancelled'],
    ['processing', 'completed'], ['completed', 'refunded'],
  ])('allows %s -> %s', (from, to) => {
    expect(validateStatusTransition(from, to)).toEqual({ isValid: true, error: null });
  });

  it.each([['cancelled', 'pending'], ['refunded', 'completed'], ['completed', 'pending'], ['nope', 'pending']])(
    'blocks %s -> %s', (from, to) => {
      expect(validateStatusTransition(from, to).error).toBe(`Cannot change status from ${from} to ${to}`);
    });

  it.each([['pending', 'on-hold'], ['on-hold', 'processing'], ['failed', 'pending']])(
    'allows %s -> %s (on hold and failed)', (from, to) => {
      expect(validateStatusTransition(from, to).isValid).toBe(true);
    });
});

describe('formatting', () => {
  it.each([
    [null, 'text', ''], [undefined, 'number', ''], ['  a ', 'text', 'a'], [' a@b.co ', 'email', 'a@b.co'],
    ['+1 (555) abc-12', 'phone', '+1 (555) -12'], ['3.5', 'number', 3.5], ['x', 'number', 0],
    ['7.9', 'integer', 7], ['x', 'integer', 0], [' raw ', 'other', ' raw '],
  ])('sanitizeInput(%j, %s)', (value, type, expected) => {
    expect(sanitizeInput(value, type)).toBe(expected);
  });

  it.each([[1234.5, '$1,234.50'], [0, '$0.00'], [undefined, '$0.00'], [-5, '-$5.00']])(
    'formatCurrency(%s)', (amount, expected) => expect(formatCurrency(amount)).toBe(expected));

  it('formats dates and handles bad input', () => {
    expect(formatDate('2026-03-15T12:00:00')).toContain('Mar 15, 2026');
    expect(formatDate(null)).toBe('N/A');
    expect(formatDate('not a date')).toBe('Invalid Date');
  });

  it.each([
    [[], 0, 0, { subtotal: 0, shipping: 0, tax: 0, total: 0 }],
    [[{ price: '10', quantity: '2' }], '5', 0.1, { subtotal: 20, shipping: 5, tax: 2, total: 27 }],
    [[{ price: 0.1 }, { price: 0.2 }], 0, 0, { subtotal: 0.3, shipping: 0, tax: 0, total: 0.3 }],
    [[{ price: 'x' }], 'x', 'x', { subtotal: 0, shipping: 0, tax: 0, total: 0 }],
  ])('calculateOrderTotals %#', (items, shipping, tax, expected) => {
    expect(calculateOrderTotals(items, shipping, tax)).toEqual(expected);
  });
});
