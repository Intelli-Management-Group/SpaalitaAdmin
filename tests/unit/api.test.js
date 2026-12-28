import { describe, expect, it } from 'vitest';
import requests, { API_BASE_URL, API_ORIGIN, getErrorMessage } from '../../src/services/api';
import { api, calls, networkError, reply } from '../fakeApi';

describe('api client', () => {
  it('uses the configured base URL', () => {
    expect(API_BASE_URL).toBe('http://api.test/api');
    expect(API_ORIGIN).toBe('http://api.test');
  });

  it.each([
    [{ response: { data: { message: 'From API' } }, message: 'axios' }, 'From API'],
    [{ message: 'axios' }, 'axios'],
    [{}, 'fallback'],
    [undefined, 'fallback'],
  ])('getErrorMessage %#', (error, expected) => {
    expect(getErrorMessage(error, 'fallback')).toBe(expected);
  });

  it.each(['get', 'post', 'put', 'patch', 'delete'])('%s returns the response body', async (method) => {
    api.on(method, '/thing', { ok: method });
    await expect(requests[method]('/thing')).resolves.toEqual({ ok: method });
  });

  it('adds the stored token without its quotes', async () => {
    sessionStorage.setItem('authToken', '"abc123"');
    api.on('get', '/thing', {});
    await requests.get('/thing');
    expect(calls[0].headers.Authorization).toBe('Bearer abc123');
  });

  it('sends no Authorization header when logged out', async () => {
    api.on('get', '/thing', {});
    await requests.get('/thing');
    expect(calls[0].headers.Authorization).toBeUndefined();
  });

  const startSession = () => {
    sessionStorage.setItem('authToken', '"t"');
    sessionStorage.setItem('user', '{}');
    localStorage.setItem('user', '{}');
    window.history.pushState({}, '', '/login'); // avoids a jsdom page navigation
  };

  it('clears the session on 401', async () => {
    startSession();
    api.on('get', '/thing', reply(401, {}));
    await expect(requests.get('/thing')).rejects.toBeTruthy();
    expect(sessionStorage.getItem('authToken')).toBeNull();
    expect(sessionStorage.getItem('user')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it.each([
    ['a wrong password on login', '/admin/login', 401],
    ['a server error', '/thing', 500],
    ['a forbidden request', '/thing', 403],
  ])('keeps the session on %s', async (_, path, status) => {
    startSession();
    api.on('post', path, reply(status, {}));
    await expect(requests.post(path, {})).rejects.toBeTruthy();
    expect(sessionStorage.getItem('authToken')).toBe('"t"');
  });

  it('rejects on network failure', async () => {
    api.on('get', '/thing', networkError('offline'));
    await expect(requests.get('/thing')).rejects.toThrow('offline');
  });
});
