import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { OwnerUser, loginOwner } from '../utils/adminApi';
import { MaterialIcon } from './MaterialIcon';

interface AdminLoginViewProps {
  onSuccess: (owner: OwnerUser) => void;
  onBackToStore: () => void;
}

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({
  onSuccess,
  onBackToStore,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Acceso Privado | Importaciones Ontario';
    const robots = document.head.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    if (robots) {
      robots.setAttribute('content', 'noindex, nofollow');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña de administrador.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const owner = await loginOwner(email, password);
      onSuccess(owner);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con el servidor de Cloudflare Workers.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-obsidian text-inverse-on-surface flex flex-col justify-between p-4 sm:p-8 relative overflow-hidden">
      {/* Iluminación ambiental discreta */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 right-1/4 w-[420px] h-[420px] rounded-full bg-primary/[0.12] blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 left-1/4 w-[380px] h-[380px] rounded-full bg-secondary-fixed/[0.06] blur-[110px]"
      />

      {/* Cabecera mínima */}
      <div className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] ring-1 ring-white/[0.1] text-[12.5px] text-surface-variant hover:text-inverse-on-surface transition-editorial cursor-pointer"
        >
          <MaterialIcon name="arrow_back" className="text-[16px]" />
          <span>Volver a la tienda</span>
        </button>

        <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-surface-variant/60">
          Acceso Restringido · Dueño
        </span>
      </div>

      {/* Tarjeta de Login Double-Bezel */}
      <main className="relative z-10 w-full max-w-md mx-auto my-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="p-1.5 rounded-[28px] bg-white/[0.05] ring-1 ring-white/[0.1] shadow-[0_32px_80px_-24px_rgba(0,0,0,0.7)]"
        >
          <div className="rounded-[22px] bg-obsidian-elevated p-7 sm:p-9 flex flex-col gap-6">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="p-1 rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.12]">
                <div className="w-14 h-14 rounded-[12px] bg-white overflow-hidden flex items-center justify-center">
                  <img
                    src="/favicon.png"
                    alt="Importaciones Ontario"
                    className="w-full h-full object-contain p-1"
                  />
                </div>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-fixed block">
                  Consola Administrativa
                </span>
                <h1 className="font-serif text-[28px] leading-tight text-inverse-on-surface font-bold mt-1">
                  Importaciones Ontario
                </h1>
                <p className="font-body-sm text-surface-variant/75 mt-1.5">
                  Inicia sesión con la cuenta única del dueño para gestionar
                  artículos, precios e imágenes.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <div>
                <label
                  htmlFor="owner-email"
                  className="font-mono text-[10.5px] uppercase tracking-wider text-surface-variant/75 block mb-1.5"
                >
                  Correo del dueño
                </label>
                <div className="flex items-center rounded-xl bg-obsidian/90 ring-1 ring-white/[0.12] focus-within:ring-secondary-fixed/60 px-3.5 transition-editorial">
                  <MaterialIcon
                    name="mail"
                    className="text-[18px] text-surface-variant/55 mr-2.5 shrink-0"
                  />
                  <input
                    id="owner-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@importacionesontario.mx"
                    className="w-full py-3 bg-transparent text-[14px] text-inverse-on-surface placeholder:text-surface-variant/40 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="owner-password"
                  className="font-mono text-[10.5px] uppercase tracking-wider text-surface-variant/75 block mb-1.5"
                >
                  Contraseña
                </label>
                <div className="flex items-center rounded-xl bg-obsidian/90 ring-1 ring-white/[0.12] focus-within:ring-secondary-fixed/60 px-3.5 transition-editorial">
                  <MaterialIcon
                    name="lock"
                    className="text-[18px] text-surface-variant/55 mr-2.5 shrink-0"
                  />
                  <input
                    id="owner-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full py-3 bg-transparent text-[14px] text-inverse-on-surface placeholder:text-surface-variant/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                    }
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-surface-variant/60 hover:text-inverse-on-surface p-1 cursor-pointer"
                  >
                    <MaterialIcon
                      name={showPassword ? 'visibility_off' : 'visibility'}
                      className="text-[18px]"
                    />
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="px-4 py-3 rounded-xl bg-primary/20 ring-1 ring-primary/40 text-primary-fixed text-[13px] flex items-start gap-2"
                >
                  <MaterialIcon
                    name="error"
                    className="text-[18px] shrink-0 mt-0.5"
                  />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="group mt-2 w-full py-3 pl-6 pr-2.5 rounded-full bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md uppercase tracking-wider font-bold flex items-center justify-between shadow-lg active:scale-[0.98] transition-editorial cursor-pointer disabled:opacity-65"
              >
                <span>
                  {submitting ? 'Verificando acceso...' : 'Entrar al Panel'}
                </span>
                <span className="w-8 h-8 rounded-full bg-obsidian/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                  <MaterialIcon
                    name={submitting ? 'hourglass_top' : 'arrow_forward'}
                    className="text-[16px]"
                  />
                </span>
              </button>
            </form>

            <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between text-[11px] font-mono text-surface-variant/55">
              <span>Cloudflare Workers + D1</span>
              <span>Storage Cloudflare R2</span>
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="relative z-10 text-center font-mono text-[11px] text-surface-variant/45">
        Importaciones Ontario · Ruta privada sin indexación
      </footer>
    </div>
  );
};
