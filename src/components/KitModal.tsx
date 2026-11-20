import React, { useState, useMemo } from 'react';
import { Escola, Turma, Kit, ItemExtra, CartItem } from '../types';
import { formatCurrency } from '../services/pdfGenerator';
import {
  X,
  Check,
  Plus,
  Minus,
  Sparkles,
  ShoppingBag,
  PackageCheck,
  User,
  ShieldAlert,
  Search,
  GraduationCap,
} from 'lucide-react';
import { EmptyState } from './EmptyState';

interface KitModalProps {
  escola: Escola;
  turmas: Turma[];
  kits: Kit[];
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
}

export const KitModal: React.FC<KitModalProps> = ({
  escola,
  turmas,
  kits,
  isOpen,
  onClose,
  onAddToCart,
}) => {
  const [selectedTurmaId, setSelectedTurmaId] = useState<string>(
    turmas[0]?.id || ''
  );
  const [alunoNome, setAlunoNome] = useState<string>('');
  const [selectedExtras, setSelectedExtras] = useState<Record<string, number>>({});
  const [alunoError, setAlunoError] = useState<boolean>(false);
  const [turmaSearch, setTurmaSearch] = useState<string>('');
  const [selectedTurnoFilter, setSelectedTurnoFilter] = useState<string>('todos');
  const [selectedSegmentoFilter, setSelectedSegmentoFilter] = useState<string>('todos');

  // Reset filters when modal opens or school changes
  React.useEffect(() => {
    if (isOpen) {
      setTurmaSearch('');
      setSelectedTurnoFilter('todos');
      setSelectedSegmentoFilter('todos');
      setAlunoError(false);
    }
  }, [isOpen, escola.id]);

  // Helper function to categorize school series into segments
  const getTurmaSegmento = (serie: string): 'infantil' | 'fund1' | 'fund2' | 'medio' | 'outro' => {
    const s = serie.toLowerCase();
    if (s.includes('infantil') || s.includes('pré') || s.includes('kindergarten') || s.includes('creche')) {
      return 'infantil';
    }
    if (
      s.includes('fundamental i') ||
      s.includes('1º ano') ||
      s.includes('2º ano') ||
      s.includes('3º ano') ||
      s.includes('4º ano') ||
      s.includes('5º ano') ||
      s.includes('year 1')
    ) {
      return 'fund1';
    }
    if (
      s.includes('fundamental ii') ||
      s.includes('6º ano') ||
      s.includes('7º ano') ||
      s.includes('8º ano') ||
      s.includes('9º ano')
    ) {
      return 'fund2';
    }
    if (s.includes('médio') || s.includes('serie') || s.includes('série')) {
      return 'medio';
    }
    return 'outro';
  };

  // Filter turmas by search query, shift (turno) and educational segment
  const filteredTurmas = useMemo(() => {
    return turmas.filter((t) => {
      // Shift filter
      if (selectedTurnoFilter !== 'todos' && t.turno.toLowerCase() !== selectedTurnoFilter.toLowerCase()) {
        return false;
      }
      // Segment filter
      if (selectedSegmentoFilter !== 'todos') {
        const seg = getTurmaSegmento(t.serie);
        if (seg !== selectedSegmentoFilter) return false;
      }
      // Free text search by series name, shift or ID
      if (!turmaSearch.trim()) return true;
      const term = turmaSearch.toLowerCase().trim();
      return (
        t.serie.toLowerCase().includes(term) ||
        t.turno.toLowerCase().includes(term) ||
        t.id.toLowerCase().includes(term) ||
        t.ano_letivo.toString().includes(term)
      );
    });
  }, [turmas, turmaSearch, selectedTurnoFilter, selectedSegmentoFilter]);

  // Synchronize initial turma or auto-select first matching turma when filtered
  React.useEffect(() => {
    if (filteredTurmas.length > 0 && (!selectedTurmaId || !filteredTurmas.some((t) => t.id === selectedTurmaId))) {
      setSelectedTurmaId(filteredTurmas[0].id);
    }
  }, [filteredTurmas, selectedTurmaId]);

  const activeTurma = useMemo(
    () => turmas.find((t) => t.id === selectedTurmaId),
    [turmas, selectedTurmaId]
  );

  const activeKit = useMemo(
    () => kits.find((k) => k.turma_id === selectedTurmaId),
    [kits, selectedTurmaId]
  );

  // Compute live total
  const extrasTotal = useMemo(() => {
    if (!activeKit) return 0;
    return activeKit.itens_extras_json.reduce((acc, extra) => {
      const qty = selectedExtras[extra.id] || 0;
      return acc + extra.preco * qty;
    }, 0);
  }, [activeKit, selectedExtras]);

  const kitBasePrice = activeKit?.preco || 0;
  const grandTotal = kitBasePrice + extrasTotal;

  if (!isOpen) return null;

  const handleToggleExtra = (extraId: string) => {
    setSelectedExtras((prev) => {
      const current = prev[extraId] || 0;
      if (current > 0) {
        const copy = { ...prev };
        delete copy[extraId];
        return copy;
      }
      return { ...prev, [extraId]: 1 };
    });
  };

  const handleExtraQuantity = (extraId: string, delta: number) => {
    setSelectedExtras((prev) => {
      const current = prev[extraId] || 0;
      const next = Math.max(1, current + delta);
      return { ...prev, [extraId]: next };
    });
  };

  const handleAddOrder = () => {
    if (!activeKit || !activeTurma) return;
    if (!alunoNome.trim()) {
      setAlunoError(true);
      return;
    }

    const extrasFormatted = activeKit.itens_extras_json
      .filter((ext) => (selectedExtras[ext.id] || 0) > 0)
      .map((ext) => ({
        item: ext,
        quantidade: selectedExtras[ext.id],
      }));

    const cartItem: CartItem = {
      cart_id: `cart-${Date.now().toString(36)}`,
      kit_id: activeKit.id,
      escola_id: escola.id,
      escola_nome: escola.nome,
      turma_id: activeTurma.id,
      serie: activeTurma.serie,
      turno: activeTurma.turno,
      aluno_nome: alunoNome.trim(),
      preco_base_kit: activeKit.preco,
      itens_obrigatorios: activeKit.itens_json,
      itens_extras_selecionados: extrasFormatted,
      subtotal: grandTotal,
    };

    onAddToCart(cartItem);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 text-white p-5 border-b border-sky-200 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-white/85 hover:text-white bg-white/15 hover:bg-white/25 rounded-full transition-colors cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-xs text-sky-100 font-bold uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4 text-amber-200" />
            <span>KitEscolar Oficial 2027 · Rio Branco - AC</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-white">{escola.nome}</h2>
          <p className="text-xs text-sky-100 mt-0.5">{escola.endereco} · {escola.bairro}</p>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1 text-slate-800">
          {/* Turma / Série Selector with Enhanced Search Bar */}
          <div className="space-y-3 bg-sky-50/60 p-4 rounded-2xl border border-sky-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-extrabold text-sky-800 uppercase tracking-wide">
                  <GraduationCap className="w-4 h-4 text-indigo-500" />
                  <span>1. Escolha a Série ou Turma do Aluno:</span>
                </label>
                <p className="text-[11px] text-slate-500">
                  {turmas.length} turmas cadastradas para o ano letivo 2027
                </p>
              </div>

              <div className="text-[11px] font-bold text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-sky-100 self-start sm:self-auto">
                Mostrando <strong className="text-sky-700">{filteredTurmas.length}</strong> de {turmas.length}
              </div>
            </div>

            {/* Campo de Busca Rápida por Série ou Nome */}
            <div className="relative">
              <Search className="w-4 h-4 text-sky-600 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Buscar série ou turma (ex: Infantil, 1º Ano, 6º Ano, Médio, Matutino)..."
                value={turmaSearch}
                onChange={(e) => setTurmaSearch(e.target.value)}
                className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-200 shadow-2xs"
              />
              {turmaSearch && (
                <button
                  type="button"
                  onClick={() => setTurmaSearch('')}
                  className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-rose-500 font-bold p-0.5 rounded cursor-pointer"
                  title="Limpar busca de turma"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Filtros Rápidos por Segmento e Turno (quando há mais de 3 turmas na escola) */}
            {turmas.length > 3 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mr-1">
                  Filtrar:
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedSegmentoFilter('todos');
                    setSelectedTurnoFilter('todos');
                    setTurmaSearch('');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    selectedSegmentoFilter === 'todos' && selectedTurnoFilter === 'todos' && !turmaSearch
                      ? 'bg-sky-600 text-white shadow-2xs'
                      : 'bg-white hover:bg-sky-50 text-slate-600 border border-slate-200'
                  }`}
                >
                  Todas ({turmas.length})
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedSegmentoFilter(selectedSegmentoFilter === 'infantil' ? 'todos' : 'infantil')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    selectedSegmentoFilter === 'infantil'
                      ? 'bg-indigo-100 text-indigo-800 font-bold shadow-2xs border border-indigo-300'
                      : 'bg-white hover:bg-sky-50 text-slate-600 border border-slate-200'
                  }`}
                >
                  Infantil / Pré
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedSegmentoFilter(selectedSegmentoFilter === 'fund1' ? 'todos' : 'fund1')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    selectedSegmentoFilter === 'fund1'
                      ? 'bg-indigo-100 text-indigo-800 font-bold shadow-2xs border border-indigo-300'
                      : 'bg-white hover:bg-sky-50 text-slate-600 border border-slate-200'
                  }`}
                >
                  Fund. I (1º ao 5º)
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedSegmentoFilter(selectedSegmentoFilter === 'fund2' ? 'todos' : 'fund2')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    selectedSegmentoFilter === 'fund2'
                      ? 'bg-indigo-100 text-indigo-800 font-bold shadow-2xs border border-indigo-300'
                      : 'bg-white hover:bg-sky-50 text-slate-600 border border-slate-200'
                  }`}
                >
                  Fund. II (6º ao 9º)
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedSegmentoFilter(selectedSegmentoFilter === 'medio' ? 'todos' : 'medio')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    selectedSegmentoFilter === 'medio'
                      ? 'bg-indigo-100 text-indigo-800 font-bold shadow-2xs border border-indigo-300'
                      : 'bg-white hover:bg-sky-50 text-slate-600 border border-slate-200'
                  }`}
                >
                  Ensino Médio
                </button>
              </div>
            )}

            {/* Grid de Turmas ou Mensagem de Nenhum Resultado */}
            {filteredTurmas.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-sky-200 bg-white text-center space-y-2">
                <Search className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-700 font-bold">
                  Nenhuma turma encontrada para "{turmaSearch}".
                </p>
                <p className="text-[11px] text-slate-500">
                  Tente buscar apenas pelo número da série (ex: "1º", "2º", "6º") ou limpe os filtros.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTurmaSearch('');
                    setSelectedSegmentoFilter('todos');
                    setSelectedTurnoFilter('todos');
                  }}
                  className="px-4 py-2 text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white rounded-xl transition-colors cursor-pointer shadow-2xs"
                >
                  Limpar busca e exibir todas ({turmas.length})
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto p-0.5">
                {filteredTurmas.map((t) => {
                  const kitObj = kits.find((k) => k.turma_id === t.id);
                  const isSelected = selectedTurmaId === t.id;

                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedTurmaId(t.id);
                        setSelectedExtras({});
                      }}
                      className={`p-3 rounded-2xl text-left border text-xs transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'bg-sky-50 border-sky-400 text-sky-900 ring-2 ring-sky-200 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 text-slate-700 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-bold text-slate-800 leading-snug">{t.serie}</span>
                        {isSelected && (
                          <div className="w-4 h-4 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        )}
                      </div>

                      <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        <span className={`px-2 py-0.5 rounded font-semibold text-[10px] ${
                          t.turno === 'Matutino'
                            ? 'bg-sky-100/80 text-sky-800'
                            : t.turno === 'Vespertino'
                            ? 'bg-amber-100/80 text-amber-800'
                            : 'bg-indigo-100/80 text-indigo-800'
                        }`}>
                          {t.turno}
                        </span>

                        {kitObj ? (
                          <span className="font-mono font-bold text-sky-700">
                            {formatCurrency(kitObj.preco)}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[10px]">Pendente</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Student Identification Input */}
          <div className="space-y-1.5 bg-slate-50/80 p-3.5 rounded-2xl border border-sky-100">
            <label className="flex items-center gap-1.5 text-xs font-bold text-sky-800">
              <User className="w-4 h-4 text-sky-600" />
              Nome Completo do Aluno (para etiquetagem do KitEscolar):
            </label>
            <input
              type="text"
              placeholder="Ex: Gabriel Silveira da Silva"
              value={alunoNome}
              onChange={(e) => {
                setAlunoNome(e.target.value);
                if (alunoError) setAlunoError(false);
              }}
              className={`w-full px-3.5 py-2.5 text-xs bg-white border rounded-xl font-semibold focus:outline-none focus:ring-2 ${
                alunoError
                  ? 'border-rose-400 focus:ring-rose-200 text-rose-700'
                  : 'border-slate-200 focus:border-sky-400 focus:ring-sky-200 text-slate-800'
              }`}
            />
            {alunoError && (
              <p className="flex items-center gap-1 text-[11px] font-bold text-rose-600 mt-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                Por favor, informe o nome do aluno antes de adicionar o kit.
              </p>
            )}
          </div>

          {/* Kit Details or Empty State */}
          {!activeKit ? (
            <div className="space-y-3">
              <EmptyState
                type="no-kits"
                title="Kit em fase de homologação"
                description="A lista oficial de materiais desta turma está sendo revisada pela equipe KitEscolar. Entre em contato pelo WhatsApp (68) 99282-7744 para priorizar sua lista."
              />
              <div className="flex justify-center">
                <a
                  href="https://api.whatsapp.com/send?phone=5568992827744"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors"
                >
                  Chamar no WhatsApp (68) 99282-7744
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Soft Closed Kit Banner */}
              <div className="bg-gradient-to-r from-sky-50 via-blue-50 to-indigo-50 text-slate-800 p-4.5 rounded-2xl shadow-xs border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 bg-sky-100 text-sky-800 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider mb-1.5">
                    <PackageCheck className="w-3.5 h-3.5 text-sky-600" />
                    Produto Fechado · Lista Completa 2027
                  </div>
                  <h4 className="text-base font-extrabold text-slate-900">
                    KitEscolar {activeTurma?.serie}
                  </h4>
                  <p className="text-xs text-slate-600">
                    Contém todos os {activeKit.itens_json.length} itens obrigatórios solicitados pelo colégio.
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <span className="text-[11px] text-slate-500 block">Preço do Kit Fechado</span>
                  <span className="text-2xl font-black text-sky-700 font-mono tabular-nums">
                    {formatCurrency(activeKit.preco)}
                  </span>
                </div>
              </div>

              {/* Mandatory Items List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-sky-800 uppercase tracking-wide">
                    Itens Obrigatórios Inclusos no Pacote Selado:
                  </h5>
                  <span className="text-xs font-bold text-sky-800 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
                    {activeKit.itens_json.length} itens inclusos
                  </span>
                </div>

                <div className="border border-sky-100 rounded-2xl divide-y divide-slate-100 max-h-56 overflow-y-auto text-xs bg-white">
                  {activeKit.itens_json.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="p-2.5 flex items-center justify-between gap-3 hover:bg-sky-50/40 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                        <div>
                          <span className="font-semibold text-slate-800">{item.nome}</span>
                          {item.marca_sugerida && (
                            <span className="text-slate-500 text-[11px] ml-1.5">
                              · Marca: <strong className="text-slate-700">{item.marca_sugerida}</strong>
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-sky-700 shrink-0 font-bold bg-sky-50 px-2 py-0.5 rounded text-[11px]">
                        {item.quantidade} {item.unidade}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Optional Extra Items */}
              {activeKit.itens_extras_json && activeKit.itens_extras_json.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <div>
                      <h5 className="text-xs font-bold text-sky-800 uppercase tracking-wide">
                        Itens Adicionais e Acessórios Opcionais:
                      </h5>
                      <p className="text-[11px] text-slate-500">
                        Marque se desejar incluir mochila, estojo ou materiais de reforço:
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeKit.itens_extras_json.map((extra) => {
                      const isSelected = (selectedExtras[extra.id] || 0) > 0;
                      const qty = selectedExtras[extra.id] || 1;

                      return (
                        <div
                          key={extra.id}
                          className={`p-3 rounded-2xl border text-xs transition-all flex flex-col justify-between ${
                            isSelected
                              ? 'bg-emerald-50/70 border-emerald-300 ring-1 ring-emerald-200'
                              : 'bg-white border-slate-200 hover:border-sky-300'
                          }`}
                        >
                          <div>
                            {extra.foto_url && (
                              <div className="w-full h-24 mb-2 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                                <img
                                  src={extra.foto_url}
                                  alt={extra.nome}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            )}
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold text-slate-800 leading-snug">
                                {extra.nome}
                              </span>
                              <span className="font-extrabold text-sky-700 whitespace-nowrap font-mono tabular-nums">
                                {formatCurrency(extra.preco)}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                              {extra.descricao}
                            </p>
                          </div>

                          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => handleToggleExtra(extra.id)}
                              className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-emerald-600 text-white shadow-2xs'
                                  : 'bg-sky-50 hover:bg-sky-100 text-sky-700'
                              }`}
                            >
                              {isSelected ? '✓ Adicionado' : '+ Adicionar'}
                            </button>

                            {isSelected && (
                              <div className="flex items-center gap-1.5 bg-white border border-emerald-200 rounded-lg px-1.5 py-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleExtraQuantity(extra.id, -1)}
                                  className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-bold font-mono text-xs px-1 text-emerald-700">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => handleExtraQuantity(extra.id, 1)}
                                  className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Sticky Footer / CTA */}
        {activeKit && (
          <div className="p-4 bg-slate-50 border-t border-sky-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="text-xs font-semibold text-slate-600">Total com Extras:</span>
              <span className="text-2xl font-black text-sky-700 font-mono tabular-nums">
                {formatCurrency(grandTotal)}
              </span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="w-1/2 sm:w-auto px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl cursor-pointer"
              >
                Voltar
              </button>

              <button
                type="button"
                onClick={handleAddOrder}
                className="w-1/2 sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl shadow-md transition-transform active:scale-95 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Adicionar ao Carrinho</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
