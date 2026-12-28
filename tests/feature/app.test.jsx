import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../src/App';
import DashboardLayout from '../../src/components/Layout/DashboardLayout';
import Dashboard from '../../src/pages/Dashboard/Dashboard';
import Login from '../../src/pages/Login/Login';
import Shipping from '../../src/pages/Shipping/Shipping';
import { api, networkError, reply } from '../fakeApi';
import { byName, renderPage } from '../render';

const openApp = (url) => {
  window.history.pushState({}, '', url);
  return { user: userEvent.setup(), ...render(<App />) };
};
const loggedIn = () => {
  localStorage.setItem('user', JSON.stringify({ username: 'admin' }));
  sessionStorage.setItem('authToken', '"t"');
};

describe('routing', () => {
  beforeEach(() => api.on('get', /.*/, { success: true, data: [] }));

  it.each(['/', '/dashboard', '/orders', '/shipping', '/user/edit/new', '/nowhere'])(
    'sends a visitor from %s to login', async (url) => {
      openApp(url);
      expect(await screen.findByRole('heading', { name: 'Welcome Back' })).toBeInTheDocument();
      expect(window.location.pathname).toBe('/login');
    });

  it.each([
    ['/orders', 'Orders'], ['/user', 'Users'], ['/product', 'Products'], ['/category', 'Categories'],
    ['/giftCards', 'Gift Cards'], ['/coupon', 'Coupon'], ['/services', 'Services'], ['/seo', 'SEO Management'],
    ['/bookingPolicy', 'Booking Policy'], ['/monthly-special', 'Monthly Special'], ['/gallery', 'Gallery'],
    ['/nowhere', 'Dashboard'],
  ])('shows %s to an admin', async (url, heading) => {
    loggedIn();
    openApp(url);
    expect(await screen.findByRole('heading', { name: heading, level: 1 })).toBeInTheDocument();
  });

  it('logs in, visits a page and logs out', async () => {
    api.on('post', '/admin/login', { data: { username: 'admin' }, token: 'jwt' });
    api.on('post', '/admin/logout', {});
    const { user, container } = openApp('/login');
    await user.type(await screen.findByLabelText('Username'), 'admin');
    await user.type(screen.getByLabelText('Password'), 'pw');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));
    await screen.findByRole('heading', { name: 'Dashboard' });
    await user.click(screen.getByRole('link', { name: 'Coupon' }));
    await screen.findByRole('heading', { name: 'Coupon', level: 1 });
    await user.click(container.querySelector('.topbar-right button'));
    await screen.findByRole('heading', { name: 'Welcome Back' });
    expect(sessionStorage.getItem('authToken')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });
});

describe('Login', () => {
  const signIn = async (user, name = 'admin', password = 'pw') => {
    if (name) await user.type(screen.getByLabelText('Username'), name);
    if (password) await user.type(screen.getByLabelText('Password'), password);
    await user.click(screen.getByRole('button', { name: 'Sign In' }));
  };
  const open = () => renderPage(<Login />, { url: '/login' });

  it.each([['', ''], ['admin', ''], ['', 'pw']])('requires both fields (%j, %j)', async (name, password) => {
    const { user } = open();
    await signIn(user, name, password);
    expect(screen.getByText('Please fill in all fields')).toBeInTheDocument();
    expect(api.calls('post')).toHaveLength(0);
  });

  it.each([
    [reply(401, { message: 'Wrong password' }), 'Wrong password'],
    [reply(500, {}), 'Login failed'],
    [networkError(), 'Login failed'],
  ])('reports a failed login %#', async (response, message) => {
    api.on('post', '/admin/login', response);
    const { user } = open();
    await signIn(user);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });

  it('remembers the username only when asked', async () => {
    api.on('post', '/admin/login', { data: {}, token: 'jwt' });
    const { user } = open();
    await user.click(screen.getByRole('checkbox'));
    await signIn(user);
    await waitFor(() => expect(localStorage.getItem('username')).toBe('admin'));
  });

  it('prefills a remembered username', () => {
    localStorage.setItem('rememberMe', 'true');
    localStorage.setItem('username', 'boss');
    open();
    expect(screen.getByLabelText('Username')).toHaveValue('boss');
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('can show the password', async () => {
    const { user, container } = open();
    await user.click(container.querySelector('.toggle-password'));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
  });
});

describe('Dashboard', () => {
  it('shows the statistics, defaulting missing ones to zero', async () => {
    api.on('get', '/dashboard', { success: true, data: { totalOrders: 12 } });
    const { container } = renderPage(<Dashboard />);
    expect(await screen.findByText('12')).toBeInTheDocument();
    expect([...container.querySelectorAll('.stat-value')].map((e) => e.textContent)).toEqual(['12', '0', '0', '0', '0', '0', '0']);
  });

  it('can retry after an error', async () => {
    api.on('get', '/dashboard', reply(500, {}));
    const { user } = renderPage(<Dashboard />);
    const retry = await screen.findByRole('button', { name: 'Retry' });
    api.on('get', '/dashboard', { success: true, data: { totalOrders: 3 } });
    await user.click(retry);
    expect(await screen.findByText('3')).toBeInTheDocument();
  });
});

describe('Shipping', () => {
  const open = async (flatRate = 10) => {
    api.on('get', '/shipping', { success: true, data: { flatRate } });
    const view = renderPage(<Shipping />);
    const input = await screen.findByLabelText('Flat shipping rate ($)');
    return { ...view, input, save: () => view.user.click(screen.getByRole('button', { name: 'Save Shipping Rate' })) };
  };

  it('shows the current rate', async () => {
    expect((await open(7.5)).input).toHaveValue(7.5);
  });

  it.each([['0', 0], ['12.99', 12.99], ['10000', 10000]])('saves %s', async (typed, sent) => {
    api.on('put', '/shipping', { success: true, message: 'Saved', data: { flatRate: sent } });
    const { user, input, save } = await open();
    await user.clear(input);
    await user.type(input, typed);
    await save();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Saved'));
    expect(api.calls('put')[0].data).toEqual({ flatRate: sent });
  });

  it.each([
    ['', 'Please fill the required field: Flat shipping rate'],
    ['-1', 'Flat shipping rate must be between 0 and 10000'],
    ['10001', 'Flat shipping rate must be between 0 and 10000'],
  ])('rejects %j', async (typed, message) => {
    const { input, save } = await open();
    fireEvent.change(input, { target: { value: typed } });
    await save();
    expect(screen.getByText(message)).toHaveClass('error-banner');
    expect(input).toHaveClass('field-error');
    expect(api.calls('put')).toHaveLength(0);
  });

  it('shows a save error', async () => {
    api.on('put', '/shipping', reply(500, { message: 'Database down' }));
    const { save } = await open();
    await save();
    expect(await screen.findByText('Database down')).toHaveClass('error-banner');
  });

  it('shows a load error without a form', async () => {
    api.on('get', '/shipping', reply(500, { message: 'No settings' }));
    const { container } = renderPage(<Shipping />);
    expect(await screen.findByText('No settings')).toBeInTheDocument();
    expect(container.querySelector('form')).toBeNull();
    expect(byName(container, 'flatRate')).toBeNull();
  });
});

describe('sidebar', () => {
  it('keeps its scroll position across pages', () => {
    loggedIn();
    const first = renderPage(<DashboardLayout />);
    const nav = first.container.querySelector('.sidebar-nav');
    nav.scrollTop = 120;
    fireEvent.scroll(nav);
    first.unmount();
    const second = renderPage(<DashboardLayout />);
    expect(second.container.querySelector('.sidebar-nav').scrollTop).toBe(120);
  });

  it('marks the current page and opens on small screens', async () => {
    const { user, container } = renderPage(<DashboardLayout />, { url: '/seo' });
    expect(screen.getByRole('link', { name: 'SEO Management' })).toHaveClass('active');
    await user.click(container.querySelector('.menu-toggle'));
    expect(container.querySelector('.sidebar')).toHaveClass('open');
    await user.click(container.querySelector('.sidebar-overlay'));
    expect(container.querySelector('.sidebar')).not.toHaveClass('open');
  });
});
