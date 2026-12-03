import { NavTab, Product } from '../types/duality';
import { OWNER_WHATSAPP_DISPLAY } from './vaultAccess';

export const SITE_NAME = 'Importaciones Ontario';
export const LOGO_PATH =
  '/assets/aistudio/Gemini_Generated_Image_657w9m657w9m657w_572516f3.jpeg';
export const SEO_IMAGE_PATH =
  '/src/assets/images/ontario_seo_share_card_1796253666247.jpg';

export interface SeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImageUrl: string;
  ogImageAlt: string;
  logoUrl: string;
  robots: string;
}

/**
 * Resolves a local asset or path into an absolute URL when an origin is available.
 */
export function resolveAbsoluteUrl(path: string, origin?: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!origin) {
    return normalizedPath;
  }
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}${normalizedPath}`;
}

/**
 * Builds page-specific SEO metadata with optimal title (30–60 chars)
 * and meta description (120–160 chars) lengths.
 */
export function buildSeoMetadata(
  tab: NavTab,
  origin?: string,
  pathname = '/'
): SeoMetadata {
  const canonicalUrl = resolveAbsoluteUrl(pathname || '/', origin);
  const ogImageUrl = resolveAbsoluteUrl(SEO_IMAGE_PATH, origin);
  const logoUrl = resolveAbsoluteUrl(LOGO_PATH, origin);
  const ogImageAlt =
    'Importaciones Ontario — Catálogo de ropa urbana, tenis y calzado de importación en México';

  if (tab === 'explorar') {
    return {
      title: 'Catálogo de Ropa y Calzado | Importaciones Ontario',
      description:
        'Explora nuestro catálogo completo de tenis económicos y moda de importación en MXN. Elige tu talla, descarga tu nota PDF y pide fácil por WhatsApp.',
      canonicalUrl,
      ogImageUrl,
      ogImageAlt,
      logoUrl,
      robots: 'index, follow',
    };
  }

  if (tab === 'boutique') {
    return {
      title: 'El Vault de Lujo Privado | Importaciones Ontario',
      description:
        'Accede al catálogo privado de marcas de lujo en Importaciones Ontario con precios en MXN, garantía de autenticidad y atención directa por WhatsApp.',
      canonicalUrl,
      ogImageUrl,
      ogImageAlt,
      logoUrl,
      robots: 'noindex, nofollow',
    };
  }

  return {
    title: 'Importaciones Ontario — Ropa y Calzado de Importación',
    description:
      'Descubre tenis, ropa urbana y calzado de importación en pesos mexicanos (MXN). Genera tu pedido en PDF y envíalo directo por WhatsApp a todo México.',
    canonicalUrl,
    ogImageUrl,
    ogImageAlt,
    logoUrl,
    robots: 'index, follow',
  };
}

/**
 * Builds Schema.org JSON-LD graph (ClothingStore + WebSite + public Product ItemList)
 * excluding private Vault items from public search engine indexing.
 */
export function buildStructuredData(
  products: Product[],
  origin?: string,
  options?: {
    whatsappDisplay?: string;
    minFloorPrice?: number;
    maxFloorPrice?: number;
  }
): Record<string, unknown> {
  const siteUrl = resolveAbsoluteUrl('/', origin);
  const logoUrl = resolveAbsoluteUrl(LOGO_PATH, origin);
  const seoImageUrl = resolveAbsoluteUrl(SEO_IMAGE_PATH, origin);

  const floorProducts = products.filter((p) => p.universe === 'floor');
  const publicProducts = floorProducts.slice(0, 12);
  const prices = floorProducts.map((p) => p.price).filter((n) => n > 0);
  const minPrice =
    options?.minFloorPrice ?? (prices.length > 0 ? Math.min(...prices) : 0);
  const maxPrice =
    options?.maxFloorPrice ?? (prices.length > 0 ? Math.max(...prices) : 0);
  const priceRange =
    minPrice > 0 && maxPrice > 0
      ? `$${Math.round(minPrice).toLocaleString('es-MX')} - $${Math.round(maxPrice).toLocaleString('es-MX')} MXN`
      : 'MXN';
  const telephoneDisplay = options?.whatsappDisplay ?? OWNER_WHATSAPP_DISPLAY;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ClothingStore',
        '@id': `${siteUrl}#store`,
        name: SITE_NAME,
        alternateName: 'Importadora Ontario',
        description:
          'Tienda mexicana de ropa urbana, tenis económicos y calzado de importación directa en pesos mexicanos (MXN) con pedidos en PDF por WhatsApp.',
        url: siteUrl,
        logo: logoUrl,
        image: seoImageUrl,
        telephone: `+52 ${telephoneDisplay}`,
        currenciesAccepted: 'MXN',
        priceRange,
        areaServed: {
          '@type': 'Country',
          name: 'México',
        },
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'MX',
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}#website`,
        name: SITE_NAME,
        url: siteUrl,
        inLanguage: 'es-MX',
        publisher: {
          '@id': `${siteUrl}#store`,
        },
      },
      {
        '@type': 'ItemList',
        '@id': `${siteUrl}#catalog`,
        name: 'Catálogo Destacado de Calzado — Importaciones Ontario',
        numberOfItems: publicProducts.length,
        itemListElement: publicProducts.map((product, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'Product',
            name: product.title,
            sku: product.passport?.serial ?? product.id.toUpperCase(),
            description: product.description,
            image: resolveAbsoluteUrl(product.image, origin),
            brand: {
              '@type': 'Brand',
              name: product.brand,
            },
            offers: {
              '@type': 'Offer',
              priceCurrency: 'MXN',
              price: String(product.price),
              availability: 'https://schema.org/InStock',
              url: siteUrl,
            },
          },
        })),
      },
    ],
  };
}

function upsertMeta(
  attr: 'name' | 'property',
  key: string,
  content: string
): void {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Synchronizes document <head> SEO tags, OpenGraph/Twitter social cards,
 * canonical link, and Schema.org JSON-LD in client-side navigation.
 */
export function applyDocumentSeo(
  meta: SeoMetadata,
  structuredData: Record<string, unknown>
): void {
  if (typeof document === 'undefined') return;

  document.title = meta.title;
  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots);

  upsertLink('canonical', meta.canonicalUrl);

  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:locale', 'es_MX');
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:url', meta.canonicalUrl);
  upsertMeta('property', 'og:image', meta.ogImageUrl);
  upsertMeta('property', 'og:image:alt', meta.ogImageAlt);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:image', meta.ogImageUrl);
  upsertMeta('name', 'twitter:image:alt', meta.ogImageAlt);

  let script = document.getElementById(
    'ontario-jsonld'
  ) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'ontario-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(structuredData);
}
