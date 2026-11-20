import React, { useEffect } from 'react';
import { Pedido } from '../types';
import { formatCurrency, downloadOrderPdf } from '../services/pdfGenerator';
import { getWhatsAppShareUrl, OFFICIAL_WHATSAPP_NUMBER } from '../services/whatsapp';
import { getStoreSettings } from '../services/storage';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  Download,
  Calendar,
  Clock,
  MapPin,
  X,
  Phone,
  Sparkles,
  Printer,
} from 'lucide-react';

interface OrderConfirmationModalProps {
  pedido: Pedido | null;
  isOpen: boolean;
  onClose: () => void;
}

export const OrderConfirmationModal: React.FC<OrderConfirmationModalProps> = ({
  pedido,
  isOpen,
  onClose,
}) => {
  const storeSettings = getStoreSettings();

  useEffect(() => {
    if (isOpen && pedido) {
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#38BDF8', '#6366F1', '#34D399', '#FBBF24'],
        });
      } catch (e) {
        console.error('Confetti error:', e);
      }
    }
  }, [isOpen, pedido]);

  if (!isOpen || !pedido) return null;

  const [ano, mes, dia] = (pedido.data_retirada || '').split('-');
  const dataFormatada = dia ? `${dia}/${mes}/${ano}` : pedido.data_retirada;
  const whatsappUrl = getWhatsAppShareUrl(pedido, OFFICIAL_WHATSAPP_NUMBER);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible print:block">
      {/* ======================================================== */}
      {/* 1. VERSÃO PARA IMPRESSÃO (Oculta na tela, visível no print) */}
      {/* ======================================================== */}
      <div className="hidden print:block print-only w-full max-w-2xl mx-auto p-6 bg-white text-black font-sans border-2 border-slate-800 space-y-4">
        {/* Cabeçalho do Cupom / Comprovante */}
        <div className="text-center pb-3 border-b-2 border-dashed border-slate-800">
          <div className="text-xl font-black uppercase tracking-wider">{storeSettings.storeName.toUpperCase()}</div>
          <div className="text-xs font-semibold text-slate-700">KitEscolar 2027 · Volta às Aulas Rio Branco - AC</div>
          <div className="text-[11px] text-slate-600 mt-1">
            {storeSettings.address} {storeSettings.cityState ? `· ${storeSettings.cityState}` : ''}
          </div>
          <div className="text-[11px] text-slate-600">
            WhatsApp Atendimento: {storeSettings.whatsappFormatted}
          </div>
          <div className="mt-2 text-sm font-bold uppercase py-1 bg-slate-100 border border-slate-800 inline-block px-4">
            Comprovante de Pedido & Retirada de Kit Escolar
          </div>
        </div>

        {/* Informações Básicas do Pedido */}
        <div className="grid grid-cols-2 gap-2 text-xs py-2 border-b border-slate-800">
          <div>
            <strong>Nº do Pedido:</strong> #{pedido.numero_pedido}
          </div>
          <div className="text-right">
            <strong>Data do Registro:</strong> {new Date(pedido.created_at).toLocaleString('pt-BR')}
          </div>
          <div>
            <strong>Aluno(a):</strong> {pedido.aluno_nome}
          </div>
          <div className="text-right">
            <strong>Escola:</strong> {pedido.escola_nome}
          </div>
          <div>
            <strong>Responsável:</strong> {pedido.cliente_nome}
          </div>
          <div className="text-right">
            <strong>Série/Turma:</strong> {pedido.serie_turma}
          </div>
          <div>
            <strong>Telefone:</strong> {pedido.cliente_telefone}
          </div>
          <div className="text-right">
            <strong>Vendedor(a):</strong> {pedido.vendedor_nome}
          </div>
        </div>

        {/* Agendamento de Retirada */}
        <div className="p-3 bg-slate-50 border border-slate-700 rounded-lg text-xs space-y-1">
          <div className="font-bold uppercase tracking-wide">Agendamento de Retirada Física:</div>
          <div className="flex flex-wrap justify-between gap-2">
            <span><strong>Data da Retirada:</strong> {dataFormatada}</span>
            <span><strong>Horário:</strong> {pedido.hora_retirada} hrs</span>
            <span><strong>Local:</strong> {storeSettings.reference || storeSettings.storeName} ({storeSettings.address})</span>
          </div>
        </div>

        {/* Discriminação de Itens do Pedido */}
        <div className="space-y-1 text-xs">
          <div className="font-bold border-b border-slate-800 pb-1 uppercase">Itens do Pedido:</div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-400">
                <th className="py-1">Descrição</th>
                <th className="py-1 text-center">Qtd</th>
                <th className="py-1 text-right">Valor Unit.</th>
                <th className="py-1 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {pedido.itens.map((kitItem, idx) => (
                <tr key={idx}>
                  <td className="py-1.5 font-bold">
                    KitEscolar Fechado ({pedido.escola_nome} - {kitItem.serie})
                    <span className="block font-normal text-[10px] text-slate-600">
                      Kit completo lacrado com todos os itens obrigatórios da lista escolar 2027.
                    </span>
                  </td>
                  <td className="py-1.5 text-center">1 un</td>
                  <td className="py-1.5 text-right font-mono">{formatCurrency(kitItem.preco_kit)}</td>
                  <td className="py-1.5 text-right font-mono font-bold">{formatCurrency(kitItem.preco_kit)}</td>
                </tr>
              ))}
              {pedido.itens_extras.map((extra) => (
                <tr key={extra.id}>
                  <td className="py-1">
                    [Extra] {extra.nome}
                  </td>
                  <td className="py-1 text-center">{extra.quantidade} un</td>
                  <td className="py-1 text-right font-mono">{formatCurrency(extra.preco_unitario)}</td>
                  <td className="py-1 text-right font-mono font-bold">
                    {formatCurrency(extra.preco_unitario * extra.quantidade)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Resumo Financeiro */}
        <div className="pt-2 border-t-2 border-dashed border-slate-800 text-xs space-y-1">
          <div className="flex justify-between">
            <span>Subtotal de Materiais:</span>
            <span className="font-mono">{formatCurrency(pedido.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Forma de Pagamento:</span>
            <span className="font-bold uppercase">{pedido.forma_pagamento.replace('_', ' ')}</span>
          </div>
          {pedido.forma_pagamento === 'dinheiro' && pedido.troco_para && (
            <>
              <div className="flex justify-between">
                <span>Pagar com dinheiro (Troco p/):</span>
                <span className="font-mono">{formatCurrency(pedido.troco_para)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Valor do Troco a Devolver:</span>
                <span className="font-mono">{formatCurrency(pedido.valor_troco || 0)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between text-base font-black border-t-2 border-slate-800 pt-1">
            <span>TOTAL GERAL:</span>
            <span className="font-mono">{formatCurrency(pedido.total)}</span>
          </div>
        </div>

        {/* Termo e Assinatura na Retirada */}
        <div className="pt-6 text-xs text-center space-y-4">
          <p className="text-[10px] text-slate-700 italic">
            "Atesto que conferi e recebi o kit de materiais escolares devidamente etiquetado e lacrado conforme as especificações da instituição de ensino."
          </p>
          <div className="pt-6 border-t border-slate-800 max-w-sm mx-auto">
            <span className="font-bold block">{pedido.cliente_nome}</span>
            <span className="text-[10px] text-slate-600">Assinatura do Responsável na Retirada</span>
          </div>
          <div className="text-[9px] text-slate-500 pt-2">
            KitEscolar 2027 · WhatsApp {storeSettings.whatsappFormatted} · Impresso em {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR')}
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. VERSÃO EM TELA (MODAL INTERATIVO - Oculto na impressão) */}
      {/* ======================================================== */}
      <div className="no-print print:hidden bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-sky-100 overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 text-white p-5 border-b border-sky-200 relative text-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-white/85 hover:text-white bg-white/15 hover:bg-white/25 rounded-full transition-colors cursor-pointer"
            aria-label="Fechar confirmação"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-14 h-14 bg-white text-sky-600 rounded-full flex items-center justify-center mx-auto mb-3 shadow-md font-black">
            <CheckCircle2 className="w-8 h-8 stroke-[2.5] text-emerald-500" />
          </div>

          <div className="inline-flex items-center gap-1.5 bg-white/20 text-white text-[11px] font-bold px-3 py-0.5 rounded-full uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-200" />
            Pedido Concluído com Sucesso!
          </div>

          <h2 className="text-2xl font-black text-white">
            PEDIDO #{pedido.numero_pedido}
          </h2>
          <p className="text-xs text-sky-100 mt-1">
            Seu kit escolar para o Ano Letivo 2027 já foi registrado no KitEscolar!
          </p>
        </div>

        {/* Details Body */}
        <div className="p-5 space-y-4 text-xs text-slate-700">
          {/* Summary Box */}
          <div className="bg-sky-50/50 p-4 rounded-2xl border border-sky-100 space-y-2">
            <div className="flex justify-between items-center pb-2 border-b border-slate-200/70">
              <span className="font-semibold text-slate-600">Aluno(a):</span>
              <span className="font-extrabold text-sky-800">{pedido.aluno_nome}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200/70">
              <span className="font-semibold text-slate-600">Escola / Série:</span>
              <span className="font-bold text-slate-900 text-right">
                {pedido.escola_nome} · {pedido.serie_turma}
              </span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-200/70">
              <span className="font-semibold text-slate-600">Vendedor(a):</span>
              <span className="font-bold text-sky-700">{pedido.vendedor_nome}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="font-semibold text-slate-600">Valor Total:</span>
              <span className="text-base font-black text-sky-700 font-mono tabular-nums">
                {formatCurrency(pedido.total)}
              </span>
            </div>
          </div>

          {/* Pickup appointment Box */}
          <div className="bg-emerald-50/50 border border-emerald-200 p-4 rounded-2xl space-y-2 text-slate-800">
            <div className="flex items-center gap-1.5 font-bold text-emerald-800">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>Agendamento de Retirada Física</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-slate-700">
                <Clock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span>
                  Data: <strong>{dataFormatada}</strong> às <strong>{pedido.hora_retirada} hrs</strong>
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-700">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{storeSettings.reference || storeSettings.storeName} · {storeSettings.address}</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-600 pt-1 border-t border-emerald-100">
              Seu kit será montado em embalagem selada e identificado com o nome do aluno.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            {/* Imprimir Pedido Button */}
            <button
              type="button"
              onClick={handlePrint}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-2xl border border-slate-200 transition-all active:scale-98 cursor-pointer text-xs sm:text-sm shadow-2xs"
            >
              <Printer className="w-4 h-4 text-sky-700" />
              <span>Imprimir Pedido (Versão Simplificada)</span>
            </button>

            {/* Download PDF button */}
            <button
              type="button"
              onClick={() => downloadOrderPdf(pedido)}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-2xl shadow-md transition-all active:scale-98 cursor-pointer text-xs sm:text-sm"
            >
              <Download className="w-4 h-4" />
              <span>Baixar Comprovante em PDF Oficial</span>
            </button>

            {/* WhatsApp Dispatch Button */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl shadow-md transition-all active:scale-98 text-xs sm:text-sm"
            >
              <Phone className="w-4 h-4" />
              <span>Enviar Cópia para WhatsApp ({storeSettings.whatsappFormatted})</span>
            </a>

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 text-slate-600 hover:text-slate-900 font-bold text-xs transition-colors cursor-pointer"
            >
              Fechar e Voltar à Página Inicial
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
