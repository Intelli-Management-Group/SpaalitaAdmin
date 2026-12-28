import { AxiosError } from 'axios';

let routes = [];
export let calls = [];

export const resetApi = () => {
  routes = [];
  calls = [];
};

/**
 * api.on('get', '/services', body)            reply 200 with body
 * api.on('get', /^\/services/, (req) => body) compute the reply
 * api.on('put', '/x', reply(400, body))       fail with a status
 * api.on('get', '/x', networkError())         fail with no response
 * The latest matching route wins.
 */
export const api = {
  on: (method, path, response) => routes.unshift({ method, path, response }),
  calls: (method, path) =>
    calls.filter((c) => c.method === method && (!path || matches(path, c.path))),
};

export const reply = (status, data) => ({ __status: status, data });
export const networkError = (message = 'Network Error') => ({ __network: message });

const matches = (pattern, path) =>
  pattern instanceof RegExp ? pattern.test(path) : path.split('?')[0] === pattern;

export const fakeAdapter = async (config) => {
  const path = config.url.replace(/^https?:\/\/[^/]+\/api/, '');
  const request = {
    method: config.method,
    path,
    data: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
    headers: config.headers,
  };
  calls.push(request);

  const route = routes.find((r) => r.method === request.method && matches(r.path, path));
  let result = route
    ? typeof route.response === 'function' ? await route.response(request) : route.response
    : reply(404, { message: `No fake route for ${request.method} ${path}` });

  if (result?.__network) throw new AxiosError(result.__network, 'ERR_NETWORK', config);

  const status = result?.__status ?? 200;
  const response = { data: result?.__status ? result.data : result, status, headers: {}, config, request: {} };
  if (status >= 400) {
    throw new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, {}, response);
  }
  return response;
};
