import { API_URL } from './utils';

type RequestOptions = {
  method?: string;
  body?: unknown;
  params?: Record<string, string>;
  skipAuth?: boolean;
};

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, params, skipAuth = false } = options;

  let url = `${API_URL}${endpoint}`;
  if (params) {
    const searchParams = new URLSearchParams(params);
    url += `?${searchParams.toString()}`;
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (!skipAuth) {
    const token = localStorage.getItem('paniko_token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('paniko_token');
      window.location.href = '/auth';
    }
    throw new Error(json.error?.message || 'Error de conexión');
  }
  return json.data;
}

export const api = {
  get: <T>(endpoint: string, params?: Record<string, string>) => request<T>(endpoint, { params }),
  post: <T>(endpoint: string, body?: unknown) => request<T>(endpoint, { method: 'POST', body }),
  put: <T>(endpoint: string, body?: unknown) => request<T>(endpoint, { method: 'PUT', body }),
  delete: <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),
  print: (data: {
    orderId: string;
    orderType: string;
    items: Array<{ name: string; quantity: number; unitPrice: number; variantName?: string; notes?: string }>;
    subtotal: number;
    serviceCharge: number;
    cardSurcharge: number;
    discount: number;
    total: number;
    paymentMethod: string;
    amountReceived?: number;
    change?: number;
    date: string;
    time: string;
    customerName?: string;
    customerPhone?: string;
    notes?: string;
  }) => request('/printer/print-and-open', { method: 'POST', body: data }),
};
