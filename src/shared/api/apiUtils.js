/**
 * Helpers that make the UI tolerant of response envelopes the spec doesn't pin down
 * (plain arrays, Spring Data Page objects, or { success, data, message } wrappers).
 */

/**
 * Backend envelope (confirmed): { success, message, data, timestamp }.
 * Returns `data`; a 200 response with success:false is turned into a rejected promise
 * so React Query / mutations show the backend's message instead of rendering bad data.
 */
export const unwrap = (response) => {
  const body = response?.data;
  if (body && typeof body === 'object' && !Array.isArray(body) && 'success' in body && body.success === false) {
    const err = new Error(body.message || 'Request failed');
    err.response = { status: response?.status, data: body };
    throw err;
  }
  if (
    body &&
    typeof body === 'object' &&
    !Array.isArray(body) &&
    'data' in body &&
    ('success' in body || 'message' in body || 'status' in body || 'timestamp' in body)
  ) {
    return body.data;
  }
  return body;
};

const LIST_KEYS = ['content', 'items', 'records', 'data', 'results'];

const findList = (data) => {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    for (const key of LIST_KEYS) if (Array.isArray(data[key])) return data[key];
  }
  return null;
};

/**
 * Normalises a list response into
 * { items, total, totalPages, page, size, serverPaged }
 * page is 0-indexed (Spring Data).
 */
export const toPage = (data, { page = 0, size = 10 } = {}) => {
  const list = findList(data) ?? [];
  const isPageObject =
    data && !Array.isArray(data) && ('totalElements' in data || 'totalPages' in data);

  if (isPageObject) {
    const total = Number(data.totalElements ?? list.length);
    return {
      items: list,
      total,
      totalPages: Number(data.totalPages ?? Math.ceil(total / size)) || 0,
      page: Number(data.number ?? data.page ?? page),
      size: Number(data.size ?? size),
      serverPaged: true,
    };
  }

  return {
    items: list,
    total: list.length,
    totalPages: Math.ceil(list.length / size) || 0,
    page,
    size,
    serverPaged: false,
  };
};

/** Slice an unpaged list for client-side paging */
export const paginate = (items, page, size) => ({
  items: items.slice(page * size, page * size + size),
  total: items.length,
  totalPages: Math.ceil(items.length / size) || 0,
  page,
  size,
});

export const asList = (data) => findList(data) ?? [];

/** A single-object response (e.g. lookup by code) as a one-item list */
export const asListOrOne = (data) => {
  const list = findList(data);
  if (list) return list;
  return data && typeof data === 'object' ? [data] : [];
};

/**
 * Loads every page of a list endpoint.
 * fetcher(params) must resolve to the unwrapped data (array or Page object).
 * Page size stays at 100 so a backend max-page-size limit is never hit; stops after maxPages.
 */
export const fetchAllPages = async (fetcher, params = {}, { size = 100, maxPages = 30 } = {}) => {
  const first = await fetcher({ ...params, page: 0, size });
  const firstPage = toPage(first, { page: 0, size });
  if (!firstPage.serverPaged || firstPage.totalPages <= 1) return firstPage.items;

  const pages = Math.min(firstPage.totalPages, maxPages);
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, i) => fetcher({ ...params, page: i + 1, size }).then((d) => asList(d))),
  );
  return [...firstPage.items, ...rest.flat()];
};

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  const data = error?.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data?.message) return data.message;
  if (data?.error && typeof data.error === 'string') return data.error;
  if (data?.errors) {
    const first = Array.isArray(data.errors) ? data.errors[0] : Object.values(data.errors)[0];
    if (first) return typeof first === 'string' ? first : first.defaultMessage ?? first.message ?? fallback;
  }
  if (error?.code === 'ERR_NETWORK') return 'Cannot reach the server. Check the API URL and that the backend is running.';
  return error?.message || fallback;
};

/** Drop empty params so the backend never receives keyword= or companyId= */
export const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== 'ALL'),
  );

export const newRequestId = () =>
  globalThis.crypto?.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
