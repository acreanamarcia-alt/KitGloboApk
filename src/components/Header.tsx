import React from 'react';
import { ShoppingCart, ShieldCheck, Phone, MapPin, Sparkles, BookOpen } from 'lucide-react';
import { StoreLocationSettings } from '../types';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  isAdminOpen: boolean;
  onToggleAdmin: () => void;
  storeSettings?: StoreLocationSettings;
}

export const Header: React.FC<HeaderProps> = ({
  cartCount,
  onOpenCart,
  isAdminOpen,
  onToggleAdmin,
  storeSettings,
}) => {
  const cityLabel = storeSettings?.cityState || 'Rio Branco - Acre';
  const waNumber = storeSettings?.whatsappNumber || '5568992827744';
  const waFormatted = storeSettings?.whatsappFormatted || '(68) 99282-7744';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md text-slate-800 shadow-xs border-b border-sky-100">
      {/* Top Info & WhatsApp Bar */}
      <div className="bg-sky-50/90 py-1.5 px-4 text-xs border-b border-sky-100">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          {/* Left: City & School Year badge */}
          <div className="flex items-center gap-2 text-slate-600">
            <span className="flex items-center gap-1 font-semibold text-sky-700">
              <MapPin className="w-3.5 h-3.5 text-sky-600" />
              {cityLabel}
            </span>
            <span className="text-slate-300">|</span>
            <span className="bg-indigo-100 text-indigo-700 text-[10px] font-bold px-2.5 py-0.5 rounded-full tracking-wide uppercase">
              Ano Letivo 2027
            </span>
            <span className="hidden sm:inline text-slate-500">
              · Listas escolares oficiais das escolas particulares
            </span>
          </div>

          {/* Right: Direct WhatsApp */}
          <div className="flex items-center gap-3 text-xs">
            <a
              href={`https://api.whatsapp.com/send?phone=${waNumber}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-0.5 rounded-full font-bold text-[11px] border border-emerald-200 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-600" />
              <span>WhatsApp: {waFormatted}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Brand Navigation Bar */}
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* KitEscolar Brand Identity */}
        <div className="flex items-center gap-2.5 select-none">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shadow-xs">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="flex flex-col leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight">
                Kit<span className="text-sky-600">Escolar</span>
              </span>
              <span className="bg-sky-100 text-sky-700 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">
                2027
              </span>
            </div>
            <span className="text-slate-500 text-[10px] font-medium tracking-wide">
              Listas Escolares Prontas · Atendimento Personalizado
            </span>
          </div>
        </div>

        {/* Center: Navigation Switcher (Loja vs Painel Admin) */}
        <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-2xl border border-slate-200/80">
          <button
            type="button"
            onClick={() => {
              if (isAdminOpen) onToggleAdmin();
            }}
            className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              !isAdminOpen
                ? 'bg-white text-sky-700 shadow-xs border border-sky-100'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-500" />
            <span>Loja de Kits 2027</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isAdminOpen) onToggleAdmin();
            }}
            className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              isAdminOpen
                ? 'bg-white text-indigo-700 shadow-xs border border-indigo-100'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
            <span>Painel Administrativo</span>
          </button>
        </div>

        {/* Right Actions: Cart */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenCart}
            className="relative flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-xl font-bold text-xs sm:text-sm shadow-xs transition-all active:scale-95 cursor-pointer"
            aria-label="Ver Carrinho de Compras"
          >
            <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="hidden sm:inline">Meu Kit</span>
            {cartCount > 0 && (
              <span className="flex items-center justify-center w-5 h-5 bg-rose-500 text-white text-xs font-bold rounded-full shadow-2xs">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
