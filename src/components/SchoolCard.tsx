import React from 'react';
import { Escola } from '../types';
import { MapPin, ArrowRight, GraduationCap, CheckCircle2 } from 'lucide-react';

interface SchoolCardProps {
  escola: Escola;
  turmasCount: number;
  onSelect: (escola: Escola) => void;
}

export const SchoolCard: React.FC<SchoolCardProps> = ({
  escola,
  turmasCount,
  onSelect,
}) => {
  const initials = escola.nome
    .split(' ')
    .filter((w) => w.length > 2 && !['DO', 'DA', 'DE'].includes(w.toUpperCase()))
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

  return (
    <div className="group bg-white rounded-2xl border border-slate-200/80 hover:border-sky-300 hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between h-[235px] relative overflow-hidden">
      {/* Top Soft Pastel Ribbon */}
      <div
        className="absolute top-0 left-0 right-0 h-1 transition-opacity opacity-75 group-hover:opacity-100"
        style={{ backgroundColor: escola.badge_color || '#3B82F6' }}
      />

      <div>
        {/* Top Header: Logo Image (if uploaded) or Pastel Initials Badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {escola.logo_url ? (
              <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 shadow-2xs shrink-0 overflow-hidden flex items-center justify-center p-1">
                <img
                  src={escola.logo_url}
                  alt={`Logo ${escola.nome}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-base shadow-2xs shrink-0 select-none"
                style={{ backgroundColor: escola.badge_color || '#3B82F6' }}
              >
                {initials || <GraduationCap className="w-6 h-6 text-white" />}
              </div>
            )}

            <div>
              <h3 className="font-bold text-base text-slate-800 group-hover:text-sky-700 transition-colors leading-snug line-clamp-1">
                {escola.nome}
              </h3>
              <div className="flex items-center gap-1.5 text-xs mt-0.5">
                <span className="font-semibold text-emerald-700 flex items-center gap-1 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  Lista 2027 Homologada
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Address and neighborhood info */}
        <div className="mt-3.5 space-y-1 text-xs text-slate-600">
          <div className="flex items-center gap-1.5 line-clamp-1">
            <MapPin className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <span className="truncate">{escola.endereco}</span>
          </div>
          <div className="text-[11px] text-slate-500 pl-5 font-medium">
            {escola.bairro}
          </div>
        </div>
      </div>

      {/* Bottom Action Area */}
      <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">
          <strong className="text-slate-800 font-bold">{turmasCount}</strong> turmas disponíveis
        </span>

        <button
          onClick={() => onSelect(escola)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-600 hover:text-white border border-sky-200 hover:border-sky-600 rounded-xl shadow-2xs transition-all active:scale-95 cursor-pointer"
        >
          <span>Ver Kits</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
