import {
  CouponDefinition,
  Product,
  StoreSettings,
  StorefrontStats,
} from '../types/duality';

export interface OwnerUser {
  id: number;
  email: string;
  name: string;
  role: 'owner';
}

export interface AdminProduct extends Product {
  imageKey?: string;
  active?: boolean;
}

export interface StorefrontPayload {
  products: Product[];
  settings: StoreSettings;
  coupons: CouponDefinition[];
  stats: StorefrontStats;
}

export interface R2UploadResponse {
  key: string;
  url: string;
  contentType: string;
  size: number;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    if (body?.error) return body.error;
  } catch {
    // ignore JSON parse error
  }
  return fallback;
}

export async function fetchCurrentOwner(): Promise<OwnerUser | null> {
  try {
    const res = await fetch(apiUrl('/api/auth/me'), {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: OwnerUser };
    if (data?.user?.role !== 'owner') return null;
    return data.user;
  } catch {
    return null;
  }
}

export async function loginOwner(
  email: string,
  password: string
): Promise<OwnerUser> {
  const res = await fetch(apiUrl('/api/auth/login'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  });

  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo iniciar sesión. Verifica tus datos.')
    );
  }

  const data = (await res.json()) as { user?: OwnerUser };
  if (!data?.user || data.user.role !== 'owner') {
    throw new Error('Acceso restringido exclusivamente al dueño.');
  }
  return data.user;
}

export async function logoutOwner(): Promise<void> {
  try {
    await fetch(apiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // ignore network failure on logout
  }
}

export async function fetchStorefront(
  waToken?: string
): Promise<StorefrontPayload | null> {
  try {
    const query = waToken ? `?wa=${encodeURIComponent(waToken)}` : '';
    const res = await fetch(apiUrl(`/api/storefront${query}`), {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as StorefrontPayload;
    if (!Array.isArray(data?.products)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function fetchAdminSettings(): Promise<{
  settings: StoreSettings;
  coupons: CouponDefinition[];
}> {
  const res = await fetch(apiUrl('/api/admin/settings'), {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo cargar la configuración desde D1.')
    );
  }
  return (await res.json()) as {
    settings: StoreSettings;
    coupons: CouponDefinition[];
  };
}

export async function updateAdminSettings(
  settings: Partial<StoreSettings>
): Promise<StoreSettings> {
  const res = await fetch(apiUrl('/api/admin/settings'), {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo guardar la configuración en D1.')
    );
  }
  const data = (await res.json()) as { settings: StoreSettings };
  return data.settings;
}

export async function updateAdminCoupon(
  code: string,
  payload: { description?: string; value?: number; active?: boolean }
): Promise<CouponDefinition> {
  const res = await fetch(
    apiUrl(`/api/admin/coupons/${encodeURIComponent(code)}`),
    {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo actualizar el cupón en D1.')
    );
  }
  const data = (await res.json()) as { coupon: CouponDefinition };
  return data.coupon;
}

export async function fetchPublicCatalog(waToken?: string): Promise<Product[] | null> {
  const sf = await fetchStorefront(waToken);
  return sf ? sf.products : null;
}

export async function fetchAdminProducts(): Promise<AdminProduct[]> {
  const res = await fetch(apiUrl('/api/admin/products'), {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo cargar el inventario desde Cloudflare D1 (SQLite).')
    );
  }
  const data = (await res.json()) as { products?: AdminProduct[] };
  return Array.isArray(data.products) ? data.products : [];
}

export async function uploadProductImageToR2(file: File): Promise<R2UploadResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(apiUrl('/api/admin/uploads'), {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });

  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo subir la imagen a Cloudflare R2.')
    );
  }
  return (await res.json()) as R2UploadResponse;
}

export async function createAdminProduct(
  payload: Partial<AdminProduct>
): Promise<AdminProduct> {
  const res = await fetch(apiUrl('/api/admin/products'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo crear el artículo.')
    );
  }
  const data = (await res.json()) as { product: AdminProduct };
  return data.product;
}

export async function updateAdminProduct(
  id: string,
  payload: Partial<AdminProduct>
): Promise<AdminProduct> {
  const res = await fetch(apiUrl(`/api/admin/products/${encodeURIComponent(id)}`), {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo actualizar el artículo.')
    );
  }
  const data = (await res.json()) as { product: AdminProduct };
  return data.product;
}

export async function updateAdminProductPrice(
  id: string,
  price: number,
  originalPrice?: number | null
): Promise<AdminProduct> {
  const res = await fetch(
    apiUrl(`/api/admin/products/${encodeURIComponent(id)}/price`),
    {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        price,
        originalPrice: originalPrice ?? null,
      }),
    }
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo actualizar el precio.')
    );
  }
  const data = (await res.json()) as { product: AdminProduct };
  return data.product;
}

export async function updateAdminProductPopular(
  id: string,
  isPopular: boolean
): Promise<AdminProduct> {
  const res = await fetch(
    apiUrl(`/api/admin/products/${encodeURIComponent(id)}/popular`),
    {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPopular }),
    }
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'No se pudo actualizar el estado Popular del artículo.'
      )
    );
  }
  const data = (await res.json()) as { product: AdminProduct };
  return data.product;
}

export async function deleteAdminProduct(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/admin/products/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo eliminar el artículo.')
    );
  }
}

export interface BulkImportResponse {
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  total: number;
  errors?: { index: number; id?: string; error: string }[];
}

export async function bulkImportAdminProducts(
  products: Partial<AdminProduct>[],
  mode: 'skip' | 'update'
): Promise<BulkImportResponse> {
  const res = await fetch(apiUrl('/api/admin/products/bulk'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, products }),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(
        res,
        'No se pudo completar la importación masiva en Cloudflare D1.'
      )
    );
  }
  return (await res.json()) as BulkImportResponse;
}

export async function seedInitialCatalog(
  products: Product[]
): Promise<{ inserted: number; total: number }> {
  const res = await fetch(apiUrl('/api/admin/seed'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ products }),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, 'No se pudo importar el catálogo a Cloudflare D1 (SQLite).')
    );
  }
  return (await res.json()) as { inserted: number; total: number };
}
