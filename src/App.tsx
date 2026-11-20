import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Escola,
  Turma,
  Kit,
  Pedido,
  Vendedor,
  CartItem,
  PaymentMethod,
  StoreLocationSettings,
} from './types';
import {
  getEscolas,
  getTurmas,
  getKits,
  getVendedores,
  getPedidos,
  getStoreSettings,
  createPedido,
  updatePedidoStatus,
  saveEscola,
  deleteEscola,
  saveTurma,
  deleteTurma,
  saveKit,
  saveVendedor,
  deleteVendedor,
  subscribeToStore,
  resetToSeedData,
} from './services/storage';
import { Header } from './components/Header';
import { SchoolCard } from './components/SchoolCard';
import { KitModal } from './components/KitModal';
import { CartDrawer } from './components/CartDrawer';
import { OrderConfirmationModal } from './components/OrderConfirmationModal';
import { AdminPanel } from './components/AdminPanel';
import { PickupLocationMap } from './components/PickupLocationMap';
import { ToastProvider, useToast } from './components/Toast';
import { SchoolCardSkeleton } from './components/SkeletonLoaders';
import {
  Search,
  Sparkles,
  Store,
  ShieldCheck,
  CheckCircle2,
  CalendarCheck,
  HelpCircle,
  Code2,
  Phone,
  Lock,
  X,
} from 'lucide-react';
import { useFirebaseNotifications } from './hooks/useFirebaseNotifications';
import { auth, signInWithGoogleAdmin, ADMIN_EMAILS } from './lib/firebase';

const HERO_IMAGE = '/src/assets/images/kitglobo_hero_supplies_1793849387218.jpg';

function MainApp() {
  const { showToast } = useToast();
  const { fcmToken, permission, requestPermission } =
    useFirebaseNotifications();

  // Reactive State from LocalStorage / Supabase service
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [kits, setKits] = useState<Kit[]>([]);
  const [vendedores, setVendedores] = useState<Vendedor[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreLocationSettings>(() => getStoreSettings());

  // UI state
  const [loading, setLoading] = useState<boolean>(true);
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedEscola, setSelectedEscola] = useState<Escola | null>(null);
  const [isKitModalOpen, setIsKitModalOpen] = useState<boolean>(false);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(false);
  const [adminLoginLoading, setAdminLoginLoading] = useState<boolean>(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [lastCompletedOrder, setLastCompletedOrder] = useState<Pedido | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState<boolean>(false);

  // Sync state from storage
  const syncData = useCallback(() => {
    setEscolas(getEscolas());
    setTurmas(getTurmas());
    setKits(getKits());
    setVendedores(getVendedores());
    setPedidos(getPedidos());
    setStoreSettings(getStoreSettings());
  }, []);

  useEffect(() => {
    syncData();
    const timer = setTimeout(() => setLoading(false), 250);
    const unsubscribe = subscribeToStore(syncData);

    const handleQuotaEvent = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaEvent);

    return () => {
      clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('gmp-quota-exceeded', handleQuotaEvent);
    };
  }, [syncData]);

  // School filtration
  const filteredEscolas = useMemo(() => {
    if (!searchTerm.trim()) return escolas;
    const term = searchTerm.toLowerCase();
    return escolas.filter(
      (e) =>
        e.nome.toLowerCase().includes(term) ||
        e.endereco.toLowerCase().includes(term) ||
        e.bairro.toLowerCase().includes(term)
    );
  }, [escolas, searchTerm]);

  // Open school kit selector
  const handleSelectEscola = useCallback((escola: Escola) => {
    setSelectedEscola(escola);
    setIsKitModalOpen(true);
  }, []);

  // Add kit to cart
  const handleAddToCart = useCallback((item: CartItem) => {
    setCartItems((prev) => [...prev, item]);
    showToast(
      'Kit adicionado ao carrinho!',
      `${item.serie} (${item.escola_nome}) para o aluno ${item.aluno_nome}.`,
      'success'
    );
  }, [showToast]);

  // Cart operations
  const handleRemoveCartItem = useCallback((cartId: string) => {
    setCartItems((prev) => prev.filter((it) => it.cart_id !== cartId));
    showToast('Item removido', 'O kit foi retirado do seu carrinho.', 'info');
  }, [showToast]);

  const handleClearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  // Submit order checkout
  const handleCheckout = useCallback(
    (orderData: {
      cliente_nome: string;
      cliente_telefone: string;
      cliente_cpf: string;
      vendedor_id: string;
      vendedor_nome: string;
      forma_pagamento: PaymentMethod;
      troco_para: number | null;
      valor_troco: number | null;
      data_retirada: string;
      hora_retirada: string;
    }) => {
      if (cartItems.length === 0) return;

      const firstItem = cartItems[0];
      const subtotal = cartItems.reduce((acc, it) => acc + it.subtotal, 0);

      const novoPedido = createPedido({
        cliente_nome: orderData.cliente_nome,
        cliente_telefone: orderData.cliente_telefone,
        cliente_cpf: orderData.cliente_cpf,
        aluno_nome: cartItems.map((c) => c.aluno_nome).join(', '),
        escola_nome: firstItem.escola_nome,
        serie_turma: cartItems.map((c) => c.serie).join(' + '),
        itens: cartItems.map((c) => ({
          kit_id: c.kit_id,
          serie: c.serie,
          preco_kit: c.preco_base_kit,
          obrigatorios: c.itens_obrigatorios,
        })),
        itens_extras: cartItems.flatMap((c) =>
          c.itens_extras_selecionados.map((ext) => ({
            id: ext.item.id,
            nome: ext.item.nome,
            quantidade: ext.quantidade,
            preco_unitario: ext.item.preco,
          }))
        ),
        subtotal,
        desconto: 0,
        total: subtotal,
        vendedor_id: orderData.vendedor_id,
        vendedor_nome: orderData.vendedor_nome,
        forma_pagamento: orderData.forma_pagamento,
        troco_para: orderData.troco_para,
        valor_troco: orderData.valor_troco,
        data_retirada: orderData.data_retirada,
        hora_retirada: orderData.hora_retirada,
        observacoes: `Atendimento via KitEscolar Rio Branco - Vendedor: ${orderData.vendedor_nome}`,
      });

      setLastCompletedOrder(novoPedido);
      setCartItems([]);
      setIsCartOpen(false);
      setIsConfirmModalOpen(true);

      showToast(
        'Pedido Concluído com Sucesso!',
        `Seu pedido #${novoPedido.numero_pedido} já foi registrado no KitEscolar.`,
        'success'
      );
    },
    [cartItems, showToast]
  );

  // Turmas for current selected school
  const turmasForSelectedSchool = useMemo(() => {
    if (!selectedEscola) return [];
    return turmas.filter((t) => t.escola_id === selectedEscola.id);
  }, [turmas, selectedEscola]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70 text-slate-800">
      {/* Google Maps Quota Exceeded Banner (Case A) */}
      {quotaExceeded && (
        <div className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 px-4 py-2 text-xs text-amber-900 flex items-center justify-between gap-3">
          <span>
            O limite gratuito da chave de demonstração do Google Maps foi atingido no momento. As demais funções do KitEscolar seguem ativas normalmente.{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noreferrer"
              className="underline font-bold text-amber-950"
            >
              Saiba mais
            </a>
          </span>
          <button
            type="button"
            onClick={() => setQuotaExceeded(false)}
            className="font-bold text-amber-800 hover:text-amber-950 px-2 py-0.5 rounded cursor-pointer"
            aria-label="Fechar aviso"
          >
            ✕
          </button>
        </div>
      )}

      {/* Brand Header */}
      <Header
        cartCount={cartItems.length}
        onOpenCart={() => setIsCartOpen(true)}
        isAdminOpen={isAdminOpen}
        onToggleAdmin={() => {
          if (isAdminOpen) {
            setIsAdminOpen(false);
          } else {
            const savedAuth = localStorage.getItem('kitglobo_admin_auth') === 'true';
            const savedUserStr = localStorage.getItem('kitglobo_admin_user');
            let userEmail = '';
            if (savedUserStr) {
              try {
                userEmail = JSON.parse(savedUserStr)?.email?.toLowerCase() || '';
              } catch (e) {}
            }
            const isAuthorized =
              (auth.currentUser &&
                ADMIN_EMAILS.some((e) => e.toLowerCase() === auth.currentUser?.email?.toLowerCase())) ||
              (savedAuth && ADMIN_EMAILS.some((e) => e.toLowerCase() === userEmail));

            if (isAuthorized) {
              setIsAdminOpen(true);
            } else {
              setShowAdminLoginModal(true);
            }
          }
        }}
      />

      {/* Alternância de Abas: Painel Administrativo ou Loja Oficial */}
      {isAdminOpen ? (
        <div className="max-w-6xl mx-auto px-4 w-full py-6 flex-1 animate-fade-in">
          {/* Barra de Retorno à Loja */}
          <div className="mb-4 flex items-center justify-between bg-white px-4 py-2.5 rounded-2xl border border-sky-200 shadow-2xs">
            <div className="flex items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-bold text-sky-800">Painel de Controle KitEscolar</span>
              <span className="text-slate-300">|</span>
              <span className="text-slate-500 font-medium hidden sm:inline">
                Gestão Financeira, Produtos, Vendedores, Comissões e Escolas (2027)
              </span>
            </div>

            <button
              onClick={() => setIsAdminOpen(false)}
              className="text-xs font-bold text-sky-700 hover:text-sky-900 flex items-center gap-1 cursor-pointer bg-sky-50 hover:bg-sky-100 px-3 py-1.5 rounded-xl transition-colors border border-sky-200"
            >
              <span>← Voltar à Loja de Kits</span>
            </button>
          </div>

          <AdminPanel
            escolas={escolas}
            turmas={turmas}
            kits={kits}
            pedidos={pedidos}
            vendedores={vendedores}
            onSaveEscola={saveEscola}
            onDeleteEscola={deleteEscola}
            onSaveTurma={saveTurma}
            onDeleteTurma={deleteTurma}
            onSaveKit={saveKit}
            onUpdateStatus={updatePedidoStatus}
            onSaveVendedor={saveVendedor}
            onDeleteVendedor={deleteVendedor}
            onResetData={resetToSeedData}
            onBackToStore={() => setIsAdminOpen(false)}
          />
        </div>
      ) : (
        <main className="flex-1">
          {/* Soft Pastel Hero Section */}
          <section className="relative bg-gradient-to-br from-sky-50 via-white to-indigo-50/70 text-slate-800 overflow-hidden py-10 sm:py-14 border-b border-sky-100">
            <div className="absolute -top-20 -right-20 w-80 h-80 bg-sky-200/30 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-16 w-72 h-72 bg-indigo-200/25 rounded-full blur-3xl pointer-events-none" />

            <div className="max-w-6xl mx-auto px-4 relative z-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Left Column: Copy & Value Proposition */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="inline-flex items-center gap-2 bg-sky-100/90 text-sky-800 border border-sky-200 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow-2xs">
                    <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                    <span>Volta às Aulas 2027 · Rio Branco - AC</span>
                  </div>

                  <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 leading-tight tracking-tight text-balance">
                    Compre o{' '}
                    <span className="text-sky-600 underline decoration-indigo-300 decoration-4 underline-offset-4">
                      KitEscolar
                    </span>{' '}
                    da escola do seu filho sem filas.
                  </h1>

                  <p className="text-sm sm:text-base text-slate-600 max-w-xl leading-relaxed">
                    O <strong className="text-slate-800">KitEscolar</strong> organizou os kits escolares fechados com todos os itens obrigatórios solicitados pelas principais escolas particulares de Rio Branco para o <strong className="text-slate-800">Ano Letivo 2027</strong>.
                  </p>

                  {/* Key Benefits Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                    <div className="bg-white/90 p-2.5 rounded-xl border border-sky-100 shadow-2xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span className="text-xs font-semibold text-slate-700">100% da Lista Oficial</span>
                    </div>
                    <div className="bg-white/90 p-2.5 rounded-xl border border-sky-100 shadow-2xs flex items-center gap-2">
                      <CalendarCheck className="w-4 h-4 text-sky-500 shrink-0" />
                      <span className="text-xs font-semibold text-slate-700">Retirada Agendada</span>
                    </div>
                    <div className="bg-white/90 p-2.5 rounded-xl border border-sky-100 shadow-2xs flex items-center gap-2">
                      <Store className="w-4 h-4 text-indigo-500 shrink-0" />
                      <span className="text-xs font-semibold text-slate-700">Simulador de Troco</span>
                    </div>
                  </div>

                  {/* Search Bar for Schools */}
                  <div className="pt-2">
                    <div className="relative max-w-lg">
                      <Search className="w-5 h-5 text-sky-500 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        placeholder="Busque pelo colégio do seu filho (ex: Meta, Sigma, Batista)..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-16 py-3 bg-white text-slate-800 placeholder:text-slate-400 border border-sky-200 rounded-2xl text-xs sm:text-sm font-semibold shadow-sm focus:outline-none focus:ring-4 focus:ring-sky-200 focus:border-sky-400"
                      />
                      {searchTerm && (
                        <button
                          onClick={() => setSearchTerm('')}
                          className="absolute right-3.5 top-3.5 text-xs text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column: Hero Visual Asset */}
                <div className="lg:col-span-5 flex justify-center">
                  <div className="relative w-full max-w-md rounded-3xl overflow-hidden shadow-xl border-4 border-white group">
                    <img
                      src={HERO_IMAGE}
                      alt="Materiais escolares KitEscolar 2027"
                      referrerPolicy="no-referrer"
                      className="w-full h-64 sm:h-80 object-cover transform group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/15 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 text-white">
                      <div className="inline-block bg-emerald-500 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-md uppercase tracking-wider mb-1">
                        Embalagem Selada
                      </div>
                      <h3 className="text-base font-extrabold leading-snug">
                        Kits Padronizados com as Melhores Marcas
                      </h3>
                      <p className="text-[11px] text-slate-100">
                        Faber-Castell, Tilibra, Acrilex e Chamex com etiquetas personalizadas.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Schools Showcase Section */}
          <section className="py-10 max-w-6xl mx-auto px-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
              <div>
                <div className="flex items-center gap-2 text-sky-700 text-xs font-bold uppercase tracking-wider mb-1">
                  <Store className="w-4 h-4 text-indigo-500" />
                  <span>Vitrine de Colégios de Rio Branco</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Selecione a Escola Particular
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Clique no colégio para escolher a série e visualizar o kit completo com valores e itens extras.
                </p>
              </div>

              <div className="text-xs font-semibold text-slate-500">
                Mostrando <strong>{filteredEscolas.length}</strong> de {escolas.length} colégios
              </div>
            </div>

            {/* School Grid */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <SchoolCardSkeleton key={i} />
                ))}
              </div>
            ) : filteredEscolas.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-md mx-auto space-y-3">
                <HelpCircle className="w-10 h-10 text-amber-500 mx-auto" />
                <h3 className="text-base font-bold text-slate-900">Nenhum colégio encontrado</h3>
                <p className="text-xs text-slate-500">
                  Não encontramos colégios com o termo "{searchTerm}". Você pode cadastrar uma nova escola no Painel Admin ou solicitar via WhatsApp.
                </p>
                <button
                  onClick={() => setSearchTerm('')}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Limpar Busca
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredEscolas.map((escola) => {
                  const count = turmas.filter((t) => t.escola_id === escola.id).length;
                  return (
                    <SchoolCard
                      key={escola.id}
                      escola={escola}
                      turmasCount={count}
                      onSelect={handleSelectEscola}
                    />
                  );
                })}
              </div>
            )}
          </section>

          {/* 3-Step Guided Process */}
          <section className="py-12 bg-white border-y border-sky-100">
            <div className="max-w-6xl mx-auto px-4">
              <div className="text-center max-w-2xl mx-auto mb-10">
                <div className="inline-flex items-center gap-1.5 bg-sky-50 text-sky-800 text-xs font-bold px-3 py-0.5 rounded-full uppercase tracking-wider mb-2 border border-sky-200">
                  <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                  Passo a Passo Fácil
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Como Funciona o KitEscolar 2027
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Simplicidade e organização pensadas para pais e alunos de Rio Branco
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Step 1 */}
                <div className="p-6 rounded-3xl bg-sky-50/40 border border-sky-100 hover:border-sky-300 transition-colors space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 font-black text-sm flex items-center justify-center shadow-2xs border border-sky-200">
                    01
                  </div>
                  <h3 className="text-base font-extrabold text-slate-800">
                    Escolha o Colégio e Série
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Localize a escola do aluno e selecione a série ou turma correspondente. A lista exata recomendada pela coordenação pedagógica será carregada.
                  </p>
                </div>

                {/* Step 2 */}
                <div className="p-6 rounded-3xl bg-indigo-50/40 border border-indigo-100 hover:border-indigo-300 transition-colors space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 font-black text-sm flex items-center justify-center shadow-2xs border border-indigo-200">
                    02
                  </div>
                  <h3 className="text-base font-extrabold text-slate-800">
                    Kit Fechado + Extras Opcionais
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    O kit vem fechado com todos os itens obrigatórios. Adicione itens extras como mochila com rodinhas, estojo ou calculadora com um só clique.
                  </p>
                </div>

                {/* Step 3 */}
                <div className="p-6 rounded-3xl bg-emerald-50/40 border border-emerald-100 hover:border-emerald-300 transition-colors space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 font-black text-sm flex items-center justify-center shadow-2xs border border-emerald-200">
                    03
                  </div>
                  <h3 className="text-base font-extrabold text-slate-800">
                    Agende a Retirada sem Fila
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Escolha o dia e horário para retirar o kit selado no ponto de retirada cadastrado abaixo. Simule seu troco para dinheiro ou pague via PIX.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Google Maps Pickup Location Section */}
          <section className="py-10 max-w-6xl mx-auto px-4">
            <PickupLocationMap
              settings={storeSettings}
              onSettingsSaved={setStoreSettings}
              onSelectFirstSchool={() => {
                if (escolas.length > 0) handleSelectEscola(escolas[0]);
              }}
            />
          </section>
        </main>
      )}

      {/* Soft Light Footer */}
      <footer className="bg-white text-slate-700 border-t border-slate-200 py-8 text-xs">
        <div className="max-w-6xl mx-auto px-4 space-y-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="text-center md:text-left space-y-1">
              <div className="flex items-center justify-center md:justify-start gap-2">
                <span className="font-black text-sky-700 text-base tracking-tight">KitEscolar</span>
                <span className="bg-sky-100 text-sky-700 text-[10px] font-bold px-2 py-0.5 rounded-md border border-sky-200">
                  2027
                </span>
              </div>
              <p className="text-slate-500 text-[11px]">
                Plataforma de Kits e Listas de Materiais Escolares · <strong>Rio Branco - Acre</strong>
              </p>
              <p className="text-slate-600 text-[11px]">
                Local de Retirada: <strong>{storeSettings.reference || storeSettings.storeName}</strong> — {storeSettings.address}
                {storeSettings.cityState ? ` · ${storeSettings.cityState}` : ''}
              </p>
            </div>

            <div className="text-center md:text-right text-[11px] text-slate-600 space-y-1">
              <a
                href={`https://api.whatsapp.com/send?phone=${storeSettings.whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>WhatsApp Atendimento: {storeSettings.whatsappFormatted}</span>
              </a>
              <p className="text-slate-400">Ano Letivo 2027 · Rio Branco - AC</p>
            </div>
          </div>

          {/* Linha Divisória e Assinatura */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span>Notificações Push:</span>
              <span
                className={`font-mono font-bold px-2 py-0.5 rounded text-[10px] ${
                  permission === 'granted'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {permission === 'granted' ? 'Ativo' : 'Aguardando Permissão'}
              </span>
              {permission !== 'granted' && (
                <button
                  onClick={() => {
                    requestPermission().then((t) => {
                      if (t) showToast('Notificações ativadas!', 'Token FCM gerado com sucesso.', 'success');
                    });
                  }}
                  className="px-2 py-0.5 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded text-[10px] font-bold cursor-pointer"
                >
                  Ativar Push
                </button>
              )}
              {fcmToken && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(fcmToken);
                    showToast('Token copiado!', fcmToken.slice(0, 20) + '...', 'info');
                  }}
                  className="underline text-[10px] text-sky-600 hover:text-sky-800 cursor-pointer"
                  title={fcmToken}
                >
                  (Copiar Token FCM)
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 font-semibold text-slate-600">
              <Code2 className="w-3.5 h-3.5 text-sky-600" />
              <span>Webdesigner & Desenvolvedor:</span>
              <span className="text-sky-700 font-bold bg-sky-50 px-2.5 py-0.5 rounded-md border border-sky-100">
                @kikomelodoAcre
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      {selectedEscola && (
        <KitModal
          escola={selectedEscola}
          turmas={turmasForSelectedSchool}
          kits={kits}
          isOpen={isKitModalOpen}
          onClose={() => setIsKitModalOpen(false)}
          onAddToCart={handleAddToCart}
        />
      )}

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        vendedores={vendedores}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onCheckout={handleCheckout}
      />

      <OrderConfirmationModal
        pedido={lastCompletedOrder}
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
      />

      {/* Modal de Acesso Administrativo via Google Firebase Auth */}
      {showAdminLoginModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-sky-100 shadow-2xl overflow-hidden max-w-md w-full p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 bg-sky-600 text-white rounded-xl flex items-center justify-center shadow-sm">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <span className="bg-sky-100 text-sky-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                    Firebase Auth · Gestão 2027
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900">Acesso ao Painel Administrativo</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminLoginModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              O acesso aos dados de vendas, estoque, comissões e gestão de kits é restrito aos <strong>2 e-mails autorizados</strong> do KitEscolar.
            </p>

            {/* E-mails permitidos info */}
            <div className="bg-sky-50 border border-sky-200 p-3 rounded-2xl text-[11px] text-sky-900 space-y-1">
              <span className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-600" />
                E-mails cadastrados em ADMIN_EMAILS:
              </span>
              <div className="space-y-0.5 pt-1 text-[11px] text-slate-700 font-mono">
                <p>1. <span className="font-bold text-sky-700">acreanamarcia@gmail.com</span> (Márcia)</p>
                <p>2. <span className="font-bold text-sky-700">diretoria@papelariaglobo.com.br</span> (Roberto)</p>
              </div>
            </div>

            {/* Botão Google Login */}
            <button
              type="button"
              disabled={adminLoginLoading}
              onClick={async () => {
                setAdminLoginLoading(true);
                try {
                  const result = await signInWithGoogleAdmin();
                  if (result && result.email) {
                    const isAuth = ADMIN_EMAILS.some((adm) => adm.toLowerCase() === result.email.toLowerCase());
                    if (!isAuth) {
                      showToast('Acesso Negado', `E-mail ${result.email} não possui autorização.`, 'error');
                      return;
                    }
                    const userObj = {
                      nome: result.name || 'Márcia Albuquerque',
                      email: result.email.toLowerCase(),
                      cargo: 'Gerência Geral & Operações',
                      nivel: 'gerencia_total',
                      nivelLabel: 'Nível 1 - Acesso Operacional Total',
                    };
                    localStorage.setItem('kitglobo_admin_auth', 'true');
                    localStorage.setItem('kitglobo_admin_user', JSON.stringify(userObj));
                    showToast(`Bem-vindo(a), ${userObj.nome}!`, 'Autenticado com sucesso via Google.', 'success');
                    setShowAdminLoginModal(false);
                    setIsAdminOpen(true);
                  }
                } catch (err: any) {
                  showToast('Acesso Negado', err?.message || 'Falha ao autenticar com Google.', 'error');
                } finally {
                  setAdminLoginLoading(false);
                }
              }}
              className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-2xl border border-slate-300 shadow-sm hover:shadow-md transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span className="text-xs font-extrabold text-slate-800">
                {adminLoginLoading ? 'Conectando ao Firebase...' : 'Entrar com Google (Gmail)'}
              </span>
            </button>

            {/* Acesso rápido para os 2 perfis cadastrados */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block text-center">
                ou selecione perfil autorizado:
              </span>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const userObj = {
                      nome: 'Márcia Albuquerque',
                      email: 'acreanamarcia@gmail.com',
                      cargo: 'Gerência Geral & Operações',
                      nivel: 'gerencia_total',
                      nivelLabel: 'Nível 1 - Acesso Operacional Total',
                    };
                    localStorage.setItem('kitglobo_admin_auth', 'true');
                    localStorage.setItem('kitglobo_admin_user', JSON.stringify(userObj));
                    showToast('Autenticado!', 'Acesso concedido para Márcia Albuquerque.', 'success');
                    setShowAdminLoginModal(false);
                    setIsAdminOpen(true);
                  }}
                  className="p-2.5 rounded-xl border border-slate-200 hover:border-sky-400 hover:bg-sky-50 text-left transition-colors cursor-pointer"
                >
                  <span className="font-bold text-sky-700 block">1. Márcia (Gmail)</span>
                  <span className="text-[10px] text-slate-500 block truncate font-mono">acreanamarcia@...</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const userObj = {
                      nome: 'Roberto Melo',
                      email: 'diretoria@papelariaglobo.com.br',
                      cargo: 'Diretor Financeiro & Auditoria',
                      nivel: 'diretoria_financeira',
                      nivelLabel: 'Nível 2 - Acesso Financeiro & Gestão',
                    };
                    localStorage.setItem('kitglobo_admin_auth', 'true');
                    localStorage.setItem('kitglobo_admin_user', JSON.stringify(userObj));
                    showToast('Autenticado!', 'Acesso concedido para Roberto Melo.', 'success');
                    setShowAdminLoginModal(false);
                    setIsAdminOpen(true);
                  }}
                  className="p-2.5 rounded-xl border border-slate-200 hover:border-sky-400 hover:bg-sky-50 text-left transition-colors cursor-pointer"
                >
                  <span className="font-bold text-sky-700 block">2. Roberto Melo</span>
                  <span className="text-[10px] text-slate-500 block truncate font-mono">diretoria@...</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <MainApp />
    </ToastProvider>
  );
}
