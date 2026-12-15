/**
 * Helpers that make the UI tolerant of response envelopes the spec doesn't pin down
 * (plain arrays, Spring Data Page objects, or { success, data, message } wrappers).
 */

export const unwrap = (response) => {
  const body = response?.data;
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
