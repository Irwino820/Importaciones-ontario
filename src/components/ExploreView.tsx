import React, { useMemo, useState } from 'react';
import { Product, Universe } from '../types/duality';
import { SortOption, filterCatalog } from '../utils/commerce';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface ExploreViewProps {
  products: Product[];
  hasVaultAccess: boolean;
  initialUniverseFilter: 'all' | Universe;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  countdown: { hours: string; minutes: string; seconds: string };
  onAddToCart: (product: Product, variant?: string) => void;
  onInspectProduct: (product: Product) => void;
  favoriteIds: string[];
  onToggleFavorite: (productId: string) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  products,
  hasVaultAccess,
  initialUniverseFilter,
  searchQuery,
  onSearchChange,
  countdown,
  onAddToCart,
  onInspectProduct,
  favoriteIds,
  onToggleFavorite,
}) => {
  const [universeFilter, setUniverseFilter] = useState<'all' | Universe>(
    hasVaultAccess ? initialUniverseFilter : 'floor'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const effectiveUniverseFilter = hasVaultAccess ? universeFilter : 'floor';

  const accessibleProducts = useMemo(
    () =>
      products.filter((p) => hasVaultAccess || p.universe === 'floor'),
    [products, hasVaultAccess]
  );

  const categories = useMemo(() => {
    const base = accessibleProducts.filter(
      (p) =>
        effectiveUniverseFilter === 'all' ||
        p.universe === effectiveUniverseFilter
    );
    const unique = Array.from(new Set(base.map((p) => p.category)));
    return ['Todas', ...unique];
  }, [accessibleProducts, effectiveUniverseFilter]);

  const filteredProducts = useMemo(
    () =>
      filterCatalog(products, {
        hasVaultAccess,
        universeFilter: effectiveUniverseFilter,
        category: selectedCategory,
        searchQuery,
        sortBy,
      }),
    [
      products,
      hasVaultAccess,
      effectiveUniverseFilter,
      selectedCategory,
      searchQuery,
      sortBy,
    ]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 flex flex-col gap-8">
      {/* Encabezado del Catálogo */}
      <div className="rounded-2xl bg-surface-container-low p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col gap-2 max-w-xl">
          <div className="flex items-center gap-2 text-primary font-label-sm text-label-sm uppercase tracking-widest">
            <MaterialIcon name="explore" className="text-[16px]" />
            <span>
              {hasVaultAccess
                ? 'Catálogo Dual Completo'
                : 'Catálogo Importaciones Ontario'}
            </span>
          </div>
          <h1 className="font-headline-xl text-headline-xl text-on-surface">
            Explorar Importaciones Ontario
          </h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant">
            {hasVaultAccess
              ? 'Alterna libremente entre liquidaciones flash de importación y piezas exclusivas de marcas de lujo en El Vault.'
              : 'Descubre lotes de importación directa en tecnología, wearables, moda urbana y cajas sorpresa con envío rápido.'}
          </p>
        </div>

        <div className="bg-primary/10 px-5 py-3 rounded-2xl flex items-center gap-4 self-start md:self-auto">
          <div className="flex items-center gap-2 text-primary">
            <MaterialIcon name="bolt" className="text-[18px]" />
            <span className="font-label-md text-label-md uppercase font-bold">
              Cierre Flash
            </span>
          </div>
          <div className="flex items-center gap-1 font-label-md text-label-md font-bold text-on-surface tabular-nums">
            <span className="bg-primary text-on-primary px-2 py-0.5 rounded">
              {countdown.hours}
            </span>
            :
            <span className="bg-primary text-on-primary px-2 py-0.5 rounded">
              {countdown.minutes}
            </span>
            :
            <span className="bg-primary text-on-primary px-2 py-0.5 rounded">
              {countdown.seconds}
            </span>
          </div>
        </div>
      </div>

      {/* Controles de Filtro y Ordenamiento */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {hasVaultAccess ? (
            <div className="bg-surface-container-high p-1 rounded-full inline-flex items-center">
              <button
                type="button"
                onClick={() => {
                  setUniverseFilter('all');
                  setSelectedCategory('Todas');
                }}
                className={`px-4 py-2 rounded-full font-label-md text-label-md transition-all cursor-pointer whitespace-nowrap ${
                  universeFilter === 'all'
                    ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Todos ({accessibleProducts.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setUniverseFilter('floor');
                  setSelectedCategory('Todas');
                }}
                className={`px-4 py-2 rounded-full font-label-md text-label-md flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  universeFilter === 'floor'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon name="bolt" className="text-[16px]" />
                <span>Ofertas Flash</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUniverseFilter('vault');
                  setSelectedCategory('Todas');
                }}
                className={`px-4 py-2 rounded-full font-label-md text-label-md flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  universeFilter === 'vault'
                    ? 'bg-inverse-surface text-secondary-fixed shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon name="diamond" className="text-[16px]" />
                <span>El Vault (Lujo)</span>
              </button>
            </div>
          ) : (
            <span className="font-label-lg text-label-lg text-on-surface-variant tabular-nums">
              Mostrando {filteredProducts.length} artículos de importación
            </span>
          )}

          {/* Ordenar + búsqueda activa */}
          <div className="flex items-center gap-3 flex-wrap">
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="px-3 py-1.5 rounded-full bg-primary/10 text-primary font-label-sm text-label-sm flex items-center gap-1 cursor-pointer"
              >
                <span>“{searchQuery}”</span>
                <MaterialIcon name="close" className="text-[14px]" />
              </button>
            )}
            <label className="flex items-center gap-2 bg-surface-container-low px-4 py-2 rounded-full">
              <span className="font-label-sm text-label-sm uppercase text-outline">
                Ordenar:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-transparent font-label-md text-label-md text-on-surface focus:outline-none cursor-pointer"
              >
                <option value="featured">Destacados</option>
                <option value="price-asc">Precio: menor a mayor</option>
                <option value="price-desc">Precio: mayor a menor</option>
                <option value="discount">Mayor descuento</option>
              </select>
            </label>
          </div>
        </div>

        {/* Categorías */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full font-label-md text-label-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-inverse-surface text-inverse-on-surface'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cuadrícula de Productos */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl bg-surface-container-low p-12 text-center flex flex-col items-center gap-3">
          <MaterialIcon
            name="search_off"
            className="text-[40px] text-outline"
          />
          <h3 className="font-headline-md text-headline-md text-on-surface">
            Sin resultados para tu búsqueda
          </h3>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-md">
            Prueba cambiando la categoría o limpiando el término de búsqueda.
          </p>
          <button
            type="button"
            onClick={() => {
              setUniverseFilter(hasVaultAccess ? 'all' : 'floor');
              setSelectedCategory('Todas');
              onSearchChange('');
            }}
            className="mt-2 px-5 py-2.5 rounded-full bg-primary text-on-primary font-label-md text-label-md uppercase cursor-pointer"
          >
            Restablecer filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredProducts.map((item) => {
            const isVault = item.universe === 'vault';
            const isFav = favoriteIds.includes(item.id);
            return (
              <div
                key={item.id}
                className="bg-surface-container-low rounded-2xl p-4 flex flex-col justify-between shadow-xs hover:-translate-y-0.5 transition-transform duration-200 relative group"
              >
                <div>
                  <div className="relative w-full h-52 rounded-xl overflow-hidden bg-surface-container mb-3">
                    {item.badgeText && (
                      <span
                        className={`absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full font-label-sm text-[10px] font-bold uppercase ${
                          isVault
                            ? 'bg-inverse-surface text-secondary-fixed tracking-wider'
                            : 'bg-primary text-on-primary'
                        }`}
                      >
                        {isVault ? item.brand : item.badgeText}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={
                        isFav
                          ? `Quitar ${item.title} de guardados`
                          : `Guardar ${item.title}`
                      }
                      onClick={() => onToggleFavorite(item.id)}
                      className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-surface-container-lowest/90 backdrop-blur-sm flex items-center justify-center text-on-surface hover:text-primary transition-colors cursor-pointer"
                    >
                      <MaterialIcon
                        name="favorite"
                        filled={isFav}
                        className={`text-[18px] ${
                          isFav ? 'text-primary' : 'text-on-surface-variant'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => onInspectProduct(item)}
                      className="w-full h-full block cursor-pointer focus:outline-none"
                    >
                      <SafeImage
                        src={item.image}
                        alt={item.imageAlt}
                        fallbackIcon={item.fallbackIcon}
                        fallbackLabel={item.title}
                        darkFallback={isVault}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-body-sm text-outline mb-1">
                    <span className="font-label-sm uppercase font-semibold">
                      {isVault ? item.brand : item.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.shippingTag}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectProduct(item)}
                    className="block text-left font-label-lg text-label-lg text-on-surface font-bold line-clamp-2 hover:text-primary transition-colors cursor-pointer"
                  >
                    {item.title}
                  </button>
                </div>

                <div className="mt-4 pt-3 border-t border-surface-container flex items-center justify-between gap-2">
                  <div className="tabular-nums">
                    <span
                      className={`font-headline-md text-headline-md font-bold ${
                        isVault ? 'font-serif text-tertiary' : 'text-primary'
                      }`}
                    >
                      $
                      {isVault
                        ? item.price.toLocaleString('en-US')
                        : item.price.toFixed(2)}
                    </span>
                    {item.originalPrice && (
                      <span className="block font-body-sm text-body-sm text-outline line-through">
                        ${item.originalPrice.toFixed(2)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      isVault
                        ? onInspectProduct(item)
                        : onAddToCart(item, item.variants?.[0])
                    }
                    className={`px-4 py-2 rounded-full font-label-sm text-label-sm uppercase font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                      isVault
                        ? 'bg-inverse-surface text-secondary-fixed hover:opacity-90'
                        : 'bg-primary text-on-primary hover:bg-primary-container'
                    }`}
                  >
                    <MaterialIcon
                      name={isVault ? 'diamond' : 'add_shopping_cart'}
                      className="text-[16px]"
                    />
                    <span>{isVault ? 'Inspeccionar' : 'Añadir'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
