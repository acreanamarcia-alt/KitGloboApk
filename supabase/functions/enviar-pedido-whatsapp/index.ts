// Supabase Edge Function: enviar-pedido-whatsapp
// Recebe payload de pedido (via front-end ou webhook do Supabase),
// formata a mensagem oficial com generateWhatsAppMessage e retorna o link de compartilhamento.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

export const OFFICIAL_WHATSAPP_NUMBER = '5568992827744'; // (68) 99282-7744

// Headers CORS para permitir requisições do front-end
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

// Interface do Pedido
export interface PedidoPayload {
  id?: string;
  numero_pedido: number | string;
  cliente_nome: string;
  cliente_telefone: string;
  cliente_email?: string;
  aluno_nome: string;
  escola_nome: string;
  serie_turma: string;
  itens?: Array<{
    kit_id?: string;
    serie?: string;
    obrigatorios?: Array<{ nome: string; quantidade: number; marca_sugerida?: string }>;
  }>;
  itens_json?: Array<{ nome: string; quantidade: number; marca_sugerida?: string }>;
  itens_extras?: Array<{ nome: string; quantidade: number; preco_unitario?: number; preco?: number }>;
  itens_extras_json?: Array<{ nome: string; quantidade: number; preco_unitario?: number; preco?: number }>;
  total: number;
  subtotal?: number;
  status?: string;
  forma_pagamento: string;
  troco_para?: number | null;
  valor_troco?: number | null;
  data_retirada: string;
  hora_retirada: string;
  vendedor_id?: string;
  vendedor_nome?: string;
  whatsapp_notificado?: boolean;
  local_retirada?: string;
}

// Formatador de Moeda Real Brasileiro
function formatCurrency(value: number): string {
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  } catch (_e) {
    return `R$ ${Number(value || 0).toFixed(2).replace('.', ',')}`;
  }
}

// Formatador de Data de Retirada
function formatDate(dateStr: string): string {
  if (!dateStr) return 'A definir';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const [ano, mes, dia] = parts;
    return `${dia}/${mes}/${ano}`;
  }
  return dateStr;
}

/**
 * Formata o payload do pedido na mensagem oficial padronizada para o WhatsApp do KitEscolar
 */
export function generateWhatsAppMessage(pedido: PedidoPayload): string {
  const dataFormatada = formatDate(pedido.data_retirada);

  // Extrair itens obrigatórios
  let kitItens: Array<{ nome: string; quantidade: number; marca_sugerida?: string }> = [];
  if (pedido.itens && pedido.itens.length > 0 && pedido.itens[0]?.obrigatorios) {
    kitItens = pedido.itens[0].obrigatorios;
  } else if (pedido.itens_json && Array.isArray(pedido.itens_json)) {
    kitItens = pedido.itens_json;
  }

  const kitItensResumo = kitItens.length > 0
    ? kitItens
        .slice(0, 7)
        .map((item) => `  ▫️ ${item.quantidade}x ${item.nome} (${item.marca_sugerida || 'Padrão'})`)
        .join('\n')
    : '  ▫️ Kit Escolar Completo e Lacrado';

  const maisItensMsg = kitItens.length > 7
    ? `\n  ▫️ _... e mais ${kitItens.length - 7} itens inclusos na embalagem selada._`
    : '';

  // Extrair itens extras opcionais
  const extras = pedido.itens_extras || pedido.itens_extras_json || [];
  const extrasResumo = extras.length > 0
    ? '\n\n*ITENS EXTRAS SELECIONADOS:*\n' +
      extras
        .map((ext) => {
          const precoUnit = ext.preco_unitario || ext.preco || 0;
          return `  ➕ ${ext.quantidade}x ${ext.nome} - ${formatCurrency(precoUnit * ext.quantidade)}`;
        })
        .join('\n')
    : '';

  // Status formatado
  const statusLabel =
    pedido.status === 'finalizado'
      ? 'FINALIZADO'
      : pedido.status === 'pronto_retirada'
      ? 'PRONTO PARA RETIRADA'
      : pedido.status === 'em_separacao'
      ? 'EM SEPARAÇÃO'
      : pedido.status === 'pago'
      ? 'PAGAMENTO CONFIRMADO'
      : 'NOVO PEDIDO';

  // Descrição da forma de pagamento
  const formaTexto =
    pedido.forma_pagamento === 'dinheiro'
      ? `Dinheiro ${pedido.troco_para ? `(Troco para ${formatCurrency(pedido.troco_para)})` : '(Sem troco)'}`
      : pedido.forma_pagamento === 'pix'
      ? 'PIX Instantâneo'
      : 'Cartão na Retirada';

  return `📚 *KITESCOLAR 2027*
━━━━━━━━━━━━━━━━━━━━
*PEDIDO #${pedido.numero_pedido} · ${statusLabel}*

👤 *Cliente:* ${pedido.cliente_nome || 'Não informado'}
📱 *Telefone:* ${pedido.cliente_telefone || 'Não informado'}
🎒 *Aluno(a):* ${pedido.aluno_nome || 'Não informado'}
🏫 *Escola:* ${pedido.escola_nome || 'Não informado'}
🏷️ *Série/Turma:* ${pedido.serie_turma || 'Não informado'}
👨‍💼 *Vendedor:* ${pedido.vendedor_nome || 'Atendimento Central'}

📦 *ITENS DO KIT ESCOLAR:*
${kitItensResumo}${maisItensMsg}${extrasResumo}

💰 *VALOR TOTAL:* ${formatCurrency(pedido.total || 0)}
💳 *Pagamento:* ${formaTexto}

🗓️ *RETIRADA AGENDADA:*
📅 Data: ${dataFormatada} às ${pedido.hora_retirada || '10:00'} hrs
📍 *Local:* ${pedido.local_retirada || 'KitEscolar — Rio Branco - AC'}
💬 *WhatsApp:* (68) 99282-7744

Seu kit escolar oficial para o Ano Letivo 2027 já está no sistema!
Agradecemos a preferência pelo KitEscolar.`;
}

/**
 * Gera o link de compartilhamento do WhatsApp Web / App
 */
export function getWhatsAppShareUrl(pedido: PedidoPayload, targetPhone: string = OFFICIAL_WHATSAPP_NUMBER): string {
  const message = generateWhatsAppMessage(pedido);
  const cleanPhone = (targetPhone || OFFICIAL_WHATSAPP_NUMBER).replace(/\D/g, '');
  return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
}

// Inicia servidor da Edge Function
serve(async (req: Request) => {
  // Tratamento de preflight CORS (OPTIONS)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Health check / GET informativo
  if (req.method === 'GET') {
    return new Response(
      JSON.stringify({
        status: 'online',
        function: 'enviar-pedido-whatsapp',
        service: 'KitEscolar 2027',
        target_whatsapp: OFFICIAL_WHATSAPP_NUMBER,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }

  try {
    const rawBody = await req.json();

    // Suporta tanto o payload direto do front-end quanto o webhook do Supabase (payload.record)
    const pedido: PedidoPayload = rawBody.record || rawBody.pedido || rawBody;

    if (!pedido || (!pedido.numero_pedido && !pedido.id)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Payload inválido: objeto de pedido não fornecido ou sem identificador.',
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    // 1. Gera a mensagem formatada
    const mensagemFormatada = generateWhatsAppMessage(pedido);

    // 2. Gera o link para o WhatsApp Oficial KitEscolar (68) 99282-7744
    const linkWhatsAppOficial = getWhatsAppShareUrl(pedido, OFFICIAL_WHATSAPP_NUMBER);

    // 3. Gera também o link direto para o cliente (se telefone disponível)
    const telefoneClienteLimpo = (pedido.cliente_telefone || '').replace(/\D/g, '');
    const linkWhatsAppCliente = telefoneClienteLimpo
      ? getWhatsAppShareUrl(
          pedido,
          telefoneClienteLimpo.startsWith('55') ? telefoneClienteLimpo : `55${telefoneClienteLimpo}`
        )
      : null;

    console.log(`[Edge Function enviar-pedido-whatsapp] Pedido #${pedido.numero_pedido} formatado com sucesso.`);

    // 4. Retorna resposta estruturada para o front-end e para o webhook do Supabase
    return new Response(
      JSON.stringify({
        success: true,
        numero_pedido: pedido.numero_pedido,
        status: pedido.status || 'pendente',
        target_phone: OFFICIAL_WHATSAPP_NUMBER,
        whatsapp_url: linkWhatsAppOficial,
        cliente_whatsapp_url: linkWhatsAppCliente,
        message: mensagemFormatada,
        notificado_em: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('[Edge Function enviar-pedido-whatsapp] Erro ao processar:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Erro interno ao processar notificação WhatsApp.',
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
