import React, { useEffect, useMemo, useState } from 'react';
import { Product, StorefrontStats, Universe } from '../types/duality';
import {
  SortOption,
  filterCatalog,
  formatMXN,
  getProductPromoChipLabel,
} from '../utils/commerce';
import { MaterialIcon } from './MaterialIcon';
import { PopularBadge } from './PopularBadge';
import { SafeImage } from './SafeImage';

interface ExploreViewProps {
  products: Product[];
  stats: StorefrontStats;
  hasVaultAccess: boolean;
  initialUniverseFilter: 'all' | Universe;
  initialCategory?: string;
  onCategoryChange?: (category: string) => void;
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
  stats,
  hasVaultAccess,
  initialUniverseFilter,
  initialCategory = 'Todas',
  onCategoryChange,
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
  const [selectedCategory, setSelectedCategory] =
    useState<string>(initialCategory);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  const effectiveUniverseFilter = hasVaultAccess ? universeFilter : 'floor';

  const accessibleProducts = useMemo(
    () => products.filter((p) => hasVaultAccess || p.universe === 'floor'),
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

  useEffect(() => {
    if (
      selectedCategory !== 'Todas' &&
      !categories.includes(selectedCategory)
    ) {
      setSelectedCategory('Todas');
      onCategoryChange?.('Todas');
    }
  }, [categories, selectedCategory, onCategoryChange]);

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    onCategoryChange?.(cat);
  };

  const filteredProducts = useMemo(() => {
    const base = filterCatalog(products, {
      hasVaultAccess,
      universeFilter: effectiveUniverseFilter,
      category: selectedCategory,
      searchQuery,
      sortBy,
    });
    if (!onlyFavorites) return base;
    return base.filter((p) => favoriteIds.includes(p.id));
  }, [
    products,
    hasVaultAccess,
    effectiveUniverseFilter,
    selectedCategory,
    searchQuery,
    sortBy,
    onlyFavorites,
    favoriteIds,
  ]);

  const accessibleFavoriteCount = useMemo(
    () =>
      accessibleProducts.filter((p) => favoriteIds.includes(p.id)).length,
    [accessibleProducts, favoriteIds]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 sm:pt-10 pb-8 flex flex-col gap-9">
      {/* Encabezado Editorial del Catálogo */}
      <div className="p-1.5 rounded-[28px] bg-on-surface/[0.035] ring-1 ring-on-surface/[0.08]">
        <div className="rounded-[22px] bg-surface-container-lowest p-6 sm:p-8 md:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="flex flex-col gap-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-2 text-primary font-mono text-[10.5px] uppercase tracking-[0.18em] font-semibold">
              <MaterialIcon name="explore" className="text-[15px]" />
              <span>
                {hasVaultAccess
                  ? 'Catálogo Dual Completo'
                  : 'Catálogo Importaciones Ontario'}
              </span>
            </span>
            <h1 className="font-serif text-headline-xl text-on-surface">
              Explorar Importaciones Ontario
            </h1>
            <p className="font-body-lg text-on-surface-variant max-w-xl">
              {hasVaultAccess
                ? 'Alterna libremente entre ropa y calzado de importación directa y piezas exclusivas de marcas de lujo en El Vault.'
                : stats.footwearCount > 0 && stats.footwearMinPrice > 0
                ? `Descubre ${stats.footwearCount} modelos de calzado desde ${formatMXN(stats.footwearMinPrice)} y ropa urbana en pesos mexicanos con envío a todo México.`
                : 'Descubre calzado y ropa urbana de importación directa en pesos mexicanos con envío a todo México.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 self-start lg:self-end shrink-0">
            <div className="px-4 py-2.5 rounded-2xl bg-surface-container-low ring-1 ring-on-surface/[0.07] flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-primary">
                <MaterialIcon name="bolt" className="text-[17px]" />
                <span className="font-mono text-[10.5px] uppercase tracking-wider font-semibold">
                  Lote Flash
                </span>
              </div>
              <div className="flex items-center gap-1 font-mono text-[12px] font-semibold text-on-surface tabular-nums">
                <span className="bg-obsidian text-inverse-on-surface px-2 py-0.5 rounded-md">
                  {countdown.hours}
                </span>
                <span className="text-outline">:</span>
                <span className="bg-obsidian text-inverse-on-surface px-2 py-0.5 rounded-md">
                  {countdown.minutes}
                </span>
                <span className="text-outline">:</span>
                <span className="bg-obsidian text-inverse-on-surface px-2 py-0.5 rounded-md">
                  {countdown.seconds}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controles de Filtro y Ordenamiento */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {hasVaultAccess ? (
            <div className="bg-surface-container-high/90 p-1 rounded-full inline-flex items-center ring-1 ring-on-surface/[0.07]">
              <button
                type="button"
                onClick={() => {
                  setUniverseFilter('all');
                  handleSelectCategory('Todas');
                }}
                className={`px-4 py-2 rounded-full font-label-md transition-editorial cursor-pointer whitespace-nowrap ${
                  universeFilter === 'all'
                    ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Todos ({accessibleProducts.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setUniverseFilter('floor');
                  handleSelectCategory('Todas');
                }}
                className={`px-4 py-2 rounded-full font-label-md flex items-center gap-1.5 transition-editorial cursor-pointer whitespace-nowrap ${
                  universeFilter === 'floor'
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon name="bolt" className="text-[15px]" />
                <span>Ofertas Flash</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUniverseFilter('vault');
                  handleSelectCategory('Todas');
                }}
                className={`px-4 py-2 rounded-full font-label-md flex items-center gap-1.5 transition-editorial cursor-pointer whitespace-nowrap ${
                  universeFilter === 'vault'
                    ? 'bg-obsidian text-secondary-fixed shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon name="diamond" className="text-[15px]" />
                <span>El Vault (Lujo)</span>
              </button>
            </div>
          ) : (
            <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
              Mostrando{' '}
              <strong className="text-on-surface">
                {filteredProducts.length}
              </strong>{' '}
              de {accessibleProducts.length} artículos en vivo
            </span>
          )}

          {/* Ordenar + búsqueda activa + guardados */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="px-3.5 py-2 rounded-full bg-primary/10 text-primary font-label-sm flex items-center gap-1.5 cursor-pointer hover:bg-primary/15 transition-colors"
              >
                <span>“{searchQuery}”</span>
                <MaterialIcon name="close" className="text-[14px]" />
              </button>
            )}

            <button
              type="button"
              aria-pressed={onlyFavorites}
              onClick={() => setOnlyFavorites((prev) => !prev)}
              className={`px-3.5 py-2 rounded-full font-label-sm uppercase tracking-wider flex items-center gap-1.5 transition-editorial cursor-pointer ${
                onlyFavorites
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'bg-surface-container-lowest ring-1 ring-on-surface/[0.09] text-on-surface-variant hover:text-primary'
              }`}
            >
              <MaterialIcon
                name="favorite"
                filled={onlyFavorites}
                className="text-[15px]"
              />
              <span>Guardados ({accessibleFavoriteCount})</span>
            </button>

            <label
              htmlFor="catalog-sort-select"
              className="flex items-center gap-2 bg-surface-container-lowest ring-1 ring-on-surface/[0.09] px-4 py-2 rounded-full"
            >
              <span className="font-mono text-[10.5px] uppercase text-outline">
                Ordenar:
              </span>
              <select
                id="catalog-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-transparent font-label-md text-on-surface focus:outline-none cursor-pointer"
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
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`px-4 py-2 rounded-full font-label-md transition-editorial whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-obsidian text-inverse-on-surface shadow-xs'
                    : 'bg-surface-container-lowest ring-1 ring-on-surface/[0.08] text-on-surface-variant hover:ring-on-surface/20 hover:text-on-surface'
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
        <div className="rounded-[24px] bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-12 text-center flex flex-col items-center gap-3">
          <span className="w-14 h-14 rounded-2xl bg-surface-container-low flex items-center justify-center text-outline">
            <MaterialIcon name="search_off" className="text-[30px]" />
          </span>
          <h2 className="font-serif text-[22px] text-on-surface font-bold">
            Sin resultados para tu selección
          </h2>
          <p className="font-body-md text-on-surface-variant max-w-md">
            Prueba cambiando la categoría, desactivando el filtro de guardados o
            limpiando el término de búsqueda.
          </p>
          <button
            type="button"
            onClick={() => {
              setUniverseFilter(hasVaultAccess ? 'all' : 'floor');
              handleSelectCategory('Todas');
              setOnlyFavorites(false);
              onSearchChange('');
            }}
            className="mt-2 px-5 py-2.5 rounded-full bg-obsidian hover:bg-primary text-inverse-on-surface font-label-md uppercase tracking-wider transition-editorial cursor-pointer"
          >
            Restablecer filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredProducts.map((item) => {
            const isVault = item.universe === 'vault';
            const isFav = favoriteIds.includes(item.id);
            const promoChip = getProductPromoChipLabel(item);
            return (
              <article
                key={item.id}
                className="group p-1.5 rounded-[24px] bg-on-surface/[0.03] ring-1 ring-on-surface/[0.07] hover:ring-on-surface/[0.15] hover:shadow-[0_18px_40px_-22px_rgba(26,24,24,0.2)] transition-editorial"
              >
                <div className="h-full rounded-[18px] bg-surface-container-lowest p-3.5 flex flex-col justify-between">
                  <div>
                    <div className="relative w-full aspect-[4/3] rounded-[13px] overflow-hidden bg-surface-container mb-3.5">
                      {item.isPopular && <PopularBadge isVault={isVault} />}
                      <button
                        type="button"
                        aria-label={
                          isFav
                            ? `Quitar ${item.title} de guardados`
                            : `Guardar ${item.title}`
                        }
                        aria-pressed={isFav}
                        onClick={() => onToggleFavorite(item.id)}
                        className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-surface-container-lowest/95 flex items-center justify-center text-on-surface hover:text-primary shadow-xs transition-colors cursor-pointer"
                      >
                        <MaterialIcon
                          name="favorite"
                          filled={isFav}
                          className={`text-[17px] ${
                            isFav ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onInspectProduct(item)}
                        className="w-full h-full block cursor-pointer"
                      >
                        <SafeImage
                          src={item.image}
                          alt={item.imageAlt}
                          fallbackIcon={item.fallbackIcon}
                          fallbackLabel={item.title}
                          darkFallback={isVault}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-outline mb-1">
                      <span className="font-mono uppercase font-medium truncate">
                        {isVault ? item.brand : item.category}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectProduct(item)}
                      className="block text-left font-label-lg text-[15px] text-on-surface font-bold line-clamp-2 hover:text-primary transition-colors cursor-pointer"
                    >
                      {item.title}
                    </button>
                  </div>

                  <div className="mt-4 pt-3 border-t border-on-surface/[0.06] flex items-center justify-between gap-2">
                    <div className="tabular-nums">
                      <span
                        className={`font-mono text-[17px] font-bold block ${
                          isVault ? 'text-tertiary' : 'text-primary'
                        }`}
                      >
                        {formatMXN(item.price)}
                      </span>
                      {item.originalPrice && (
                        <span className="block font-mono text-[11px] text-outline line-through">
                          {formatMXN(item.originalPrice)}
                        </span>
                      )}
                      {promoChip && (
                        <span className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-emerald-700 leading-tight">
                          <MaterialIcon
                            name={
                              item.quantityPromo?.mode === 'gift'
                                ? 'redeem'
                                : 'sell'
                            }
                            className="text-[12px] shrink-0"
                          />
                          <span className="truncate">{promoChip}</span>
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
                      className={`px-3.5 py-2 rounded-full font-label-sm uppercase font-bold flex items-center gap-1.5 transition-editorial active:scale-[0.97] cursor-pointer whitespace-nowrap ${
                        isVault
                          ? 'bg-obsidian text-secondary-fixed hover:bg-tertiary hover:text-white'
                          : 'bg-obsidian text-inverse-on-surface hover:bg-primary'
                      }`}
                    >
                      <MaterialIcon
                        name={isVault ? 'diamond' : 'add_shopping_cart'}
                        className="text-[15px]"
                      />
                      <span>{isVault ? 'Ver pieza' : 'Añadir'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
