import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
  useMapsLibrary,
  useMap,
} from '@vis.gl/react-google-maps';
import { StoreLocationSettings } from '../types';
import { getStoreSettings, saveStoreSettings } from '../services/storage';
import { useToast } from './Toast';
import {
  MapPin,
  Clock,
  Phone,
  Package,
  Navigation,
  Edit3,
  Save,
  X,
  LocateFixed,
  Search,
  Store,
} from 'lucide-react';

interface PickupLocationMapProps {
  settings?: StoreLocationSettings;
  onSettingsSaved?: (updated: StoreLocationSettings) => void;
  onSelectFirstSchool?: () => void;
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err || '');
  return (
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT')
  );
}

type LatLngCoords = { lat: number; lng: number };

interface PlacePredictionLike {
  toPlace: () => {
    displayName?: string | null;
    formattedAddress?: string | null;
    location?: { lat: () => number; lng: () => number } | null;
    fetchFields: (opts: { fields: string[] }) => Promise<void>;
  };
}

interface PlaceSearchBoxProps {
  center: LatLngCoords;
  onPlacePicked: (picked: {
    placeName?: string;
    address: string;
    lat: number;
    lng: number;
  }) => void;
}

const PlaceSearchBox: React.FC<PlaceSearchBoxProps> = ({ center, onPlacePicked }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const placesLib = useMapsLibrary('places');

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLib || !container) return;

    container.replaceChildren();
    let autocomplete: HTMLElement | null = null;

    try {
      const PlaceAutocompleteCtor = (
        placesLib as unknown as {
          PlaceAutocompleteElement?: new (opts: Record<string, unknown>) => HTMLElement;
        }
      ).PlaceAutocompleteElement;
      if (!PlaceAutocompleteCtor) return;

      autocomplete = new PlaceAutocompleteCtor({
        includedRegionCodes: ['br'],
        locationBias: {
          radius: 25000,
          center,
        },
      });
      autocomplete.setAttribute('internal-usage-attribution-ids', 'gmp_mcp_codeassist_v1_aistudio');
      autocomplete.setAttribute('placeholder', 'Buscar endereço ou estabelecimento...');
      autocomplete.style.width = '100%';

      const handleSelect = async (event: Event) => {
        const selectEvent = event as unknown as {
          placePrediction?: PlacePredictionLike;
        };
        if (!selectEvent.placePrediction) return;

        try {
          const place = selectEvent.placePrediction.toPlace();
          await place.fetchFields({
            fields: ['displayName', 'formattedAddress', 'location'],
          });

          if (place.location) {
            onPlacePicked({
              placeName: place.displayName || undefined,
              address: place.formattedAddress || place.displayName || '',
              lat: place.location.lat(),
              lng: place.location.lng(),
            });
          }
        } catch (err) {
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          console.warn('Falha ao obter detalhes do local selecionado:', err);
        }
      };

      autocomplete.addEventListener('gmp-select', handleSelect);
      container.appendChild(autocomplete);

      return () => {
        if (autocomplete) {
          autocomplete.removeEventListener('gmp-select', handleSelect);
        }
        container.replaceChildren();
      };
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      console.warn('PlaceAutocompleteElement indisponível:', err);
    }
  }, [placesLib, center.lat, center.lng, onPlacePicked]);

  return (
    <div className="space-y-1">
      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
        <Search className="w-3.5 h-3.5 text-sky-600" />
        <span>Buscar endereço no Google Maps:</span>
      </label>
      <div
        ref={containerRef}
        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-2 py-1 shadow-2xs"
      />
    </div>
  );
};

interface InteractiveMapCanvasProps {
  center: LatLngCoords;
  storeName: string;
  address: string;
  reference: string;
  whatsappFormatted: string;
  isEditing: boolean;
  onMapClickPick: (coords: LatLngCoords) => void;
}

const InteractiveMapCanvas: React.FC<InteractiveMapCanvasProps> = ({
  center,
  storeName,
  address,
  reference,
  whatsappFormatted,
  isEditing,
  onMapClickPick,
}) => {
  const map = useMap();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  useEffect(() => {
    if (map) {
      map.panTo(center);
    }
  }, [map, center.lat, center.lng]);

  return (
    <div className="relative h-72 sm:h-80 w-full rounded-2xl overflow-hidden border border-sky-100 shadow-sm">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={center}
        defaultZoom={15}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        style={{ width: '100%', height: '100%' }}
        onClick={(ev) => {
          if (isEditing && ev.detail?.latLng) {
            onMapClickPick({
              lat: ev.detail.latLng.lat,
              lng: ev.detail.latLng.lng,
            });
            setInfoOpen(true);
          }
        }}
      >
        <AdvancedMarker
          ref={markerRef}
          position={center}
          title={storeName}
          onClick={() => setInfoOpen((prev) => !prev)}
        >
          <Pin background="#0284C7" borderColor="#0369A1" glyphColor="#FFFFFF" />
        </AdvancedMarker>

        {infoOpen && marker && (
          <InfoWindow
            anchor={marker}
            maxWidth={250}
            onCloseClick={() => setInfoOpen(false)}
          >
            <div className="p-1 text-slate-800 space-y-1 text-xs">
              <div className="font-bold text-sky-700">{storeName}</div>
              <div className="text-[11px] text-slate-600 leading-snug">{address}</div>
              {reference && (
                <div className="text-[10px] text-slate-500">{reference}</div>
              )}
              <div className="text-[11px] font-semibold text-emerald-700 pt-0.5">
                WhatsApp: {whatsappFormatted}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {isEditing && (
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto bg-white/95 backdrop-blur-xs text-slate-700 text-[11px] font-medium px-3 py-1.5 rounded-xl border border-sky-200 shadow-sm pointer-events-none">
          Clique em qualquer ponto do mapa para ajustar o marcador exato do seu atendimento.
        </div>
      )}
    </div>
  );
};

export const PickupLocationMap: React.FC<PickupLocationMapProps> = ({
  settings,
  onSettingsSaved,
  onSelectFirstSchool,
}) => {
  const { showToast } = useToast();
  const initial = settings || getStoreSettings();
  const [draft, setDraft] = useState<StoreLocationSettings>(initial);
  const [isEditing, setIsEditing] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  useEffect(() => {
    if (settings && !isEditing) {
      setDraft(settings);
    }
  }, [settings, isEditing]);

  const activeSettings = isEditing ? draft : settings || initial;
  const center = { lat: activeSettings.lat, lng: activeSettings.lng };
  const googleMapsDirectionsUrl = `https://www.google.com/maps/search/?api=1&query=${activeSettings.lat},${activeSettings.lng}`;
  const whatsappUrl = `https://api.whatsapp.com/send?phone=${activeSettings.whatsappNumber || '5568992827744'}`;

  const handlePlacePicked = useCallback(
    (picked: { placeName?: string; address: string; lat: number; lng: number }) => {
      setDraft((prev) => ({
        ...prev,
        address: picked.address || prev.address,
        placeName: picked.placeName || prev.placeName,
        lat: picked.lat,
        lng: picked.lng,
      }));
      showToast('Endereço selecionado!', 'Ajuste os detalhes se precisar e clique em Salvar Localização.', 'info');
    },
    [showToast]
  );

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocalização indisponível', 'Seu navegador não suporta captura automática de GPS.', 'error');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDraft((prev) => ({
          ...prev,
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        }));
        setIsEditing(true);
        setGpsLoading(false);
        showToast(
          'Localização GPS capturada!',
          'Confira o pino no mapa, preencha seu endereço textual e salve.',
          'success'
        );
      },
      () => {
        setGpsLoading(false);
        showToast(
          'Permissão necessária',
          'Permita o acesso à localização no navegador ou pesquise seu endereço manualmente.',
          'info'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: StoreLocationSettings = {
      ...draft,
      storeName: draft.storeName.trim() || 'KitEscolar',
      address: draft.address.trim() || 'Rio Branco - AC',
      whatsappNumber: '5568992827744',
      whatsappFormatted: '(68) 99282-7744',
      updatedAt: new Date().toISOString(),
    };
    saveStoreSettings(updated);
    onSettingsSaved?.(updated);
    setIsEditing(false);
    showToast(
      'Localização atualizada!',
      'Seu endereço e coordenadas foram salvos no KitEscolar.',
      'success'
    );
  };

  return (
    <section className="py-10 max-w-6xl mx-auto px-4">
      <div className="bg-white rounded-3xl overflow-hidden shadow-sm border border-sky-100">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Store Location & Actions */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-5 bg-gradient-to-br from-sky-50/70 via-white to-indigo-50/50">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 bg-sky-100 text-sky-800 text-[11px] font-bold px-3 py-1 rounded-full">
                  <Store className="w-3.5 h-3.5 text-sky-600" />
                  <span>Ponto de Retirada Oficial · KitEscolar</span>
                </span>

                <button
                  type="button"
                  onClick={() => {
                    if (isEditing) {
                      setDraft(settings || getStoreSettings());
                      setIsEditing(false);
                    } else {
                      setDraft(settings || getStoreSettings());
                      setIsEditing(true);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-semibold bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 transition-colors cursor-pointer"
                >
                  {isEditing ? (
                    <>
                      <X className="w-3.5 h-3.5" />
                      <span>Cancelar</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Alterar Minha Localização</span>
                    </>
                  )}
                </button>
              </div>

              <div>
                <h2 className="text-2xl font-extrabold text-slate-800 leading-tight">
                  Retire seu kit com praticidade
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Confira o local de atendimento no mapa ao lado ou fale direto pelo nosso WhatsApp.
                </p>
              </div>

              {!isEditing ? (
                <div className="space-y-2.5 text-xs sm:text-sm text-slate-600 bg-white/90 p-4 rounded-2xl border border-slate-200/80">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-800 block text-xs">Endereço de Atendimento:</strong>
                      <span className="text-xs text-slate-600">{activeSettings.address}</span>
                      {activeSettings.reference && (
                        <span className="block text-[11px] text-slate-500 mt-0.5">
                          {activeSettings.reference} · {activeSettings.cityState}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-800 block text-xs">Horário de Atendimento:</strong>
                      <span className="text-xs text-slate-600">{activeSettings.hours}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Phone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-800 block text-xs">WhatsApp Oficial:</strong>
                      <span className="text-xs font-bold text-emerald-700">
                        {activeSettings.whatsappFormatted}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveSettings} className="space-y-3 bg-white p-4 rounded-2xl border border-sky-200 text-xs shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sky-800">Editar Dados do Meu Local</span>
                    <button
                      type="button"
                      onClick={handleUseMyLocation}
                      disabled={gpsLoading}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 font-semibold border border-sky-200 cursor-pointer text-[11px]"
                    >
                      <LocateFixed className="w-3.5 h-3.5" />
                      <span>{gpsLoading ? 'Localizando...' : 'Usar Meu GPS'}</span>
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Seu Endereço Completo:
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Rua Exemplo, 123 - Bairro, Rio Branco - AC"
                      value={draft.address}
                      onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-300"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Ponto de Referência:
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Próximo à praça..."
                        value={draft.reference}
                        onChange={(e) => setDraft({ ...draft, reference: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-300"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Cidade / UF:
                      </label>
                      <input
                        type="text"
                        value={draft.cityState}
                        onChange={(e) => setDraft({ ...draft, cityState: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Horário de Funcionamento:
                    </label>
                    <input
                      type="text"
                      value={draft.hours}
                      onChange={(e) => setDraft({ ...draft, hours: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-300"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Latitude:</label>
                      <input
                        type="number"
                        step="0.000001"
                        value={draft.lat}
                        onChange={(e) =>
                          setDraft({ ...draft, lat: parseFloat(e.target.value) || -9.97499 })
                        }
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Longitude:</label>
                      <input
                        type="number"
                        step="0.000001"
                        value={draft.lng}
                        onChange={(e) =>
                          setDraft({ ...draft, lng: parseFloat(e.target.value) || -67.8243 })
                        }
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-700"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Salvar Minha Localização</span>
                  </button>
                </form>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-xs transition-all active:scale-95"
              >
                <Phone className="w-4 h-4" />
                <span>Falar no WhatsApp (68) 99282-7744</span>
              </a>

              <a
                href={googleMapsDirectionsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-sky-50 text-sky-700 font-bold text-xs rounded-xl border border-sky-200 transition-colors"
              >
                <Navigation className="w-4 h-4 text-sky-600" />
                <span>Abrir Rota no Maps</span>
              </a>

              {onSelectFirstSchool && (
                <button
                  type="button"
                  onClick={onSelectFirstSchool}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <Package className="w-4 h-4" />
                  <span>Ver Kits das Escolas</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Google Maps Platform Interactive Map */}
          <div className="lg:col-span-7 p-6 sm:p-8 bg-slate-50/60 border-t lg:border-t-0 lg:border-l border-slate-100 flex flex-col justify-between space-y-3">
            {mapsApiKey ? (
              <APIProvider
                apiKey={mapsApiKey}
                language="pt-BR"
                region="BR"
                libraries={['marker', 'places']}
              >
                {isEditing && (
                  <PlaceSearchBox center={center} onPlacePicked={handlePlacePicked} />
                )}

                <InteractiveMapCanvas
                  center={center}
                  storeName={activeSettings.storeName}
                  address={activeSettings.address}
                  reference={activeSettings.reference}
                  whatsappFormatted={activeSettings.whatsappFormatted}
                  isEditing={isEditing}
                  onMapClickPick={(coords) => {
                    setDraft((prev) => ({
                      ...prev,
                      lat: Number(coords.lat.toFixed(6)),
                      lng: Number(coords.lng.toFixed(6)),
                    }));
                  }}
                />
              </APIProvider>
            ) : (
              <div className="h-72 sm:h-80 w-full rounded-2xl border border-dashed border-sky-200 bg-sky-50/50 flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center">
                  <MapPin className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-sm">
                  <h4 className="font-bold text-slate-800 text-sm">
                    Mapa de Localização KitEscolar
                  </h4>
                  <p className="text-xs text-slate-500">
                    Coordenadas atuais: {activeSettings.lat.toFixed(5)}, {activeSettings.lng.toFixed(5)} · {activeSettings.address}
                  </p>
                </div>
                <a
                  href={googleMapsDirectionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-600 text-white text-xs font-bold rounded-xl"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Abrir no Google Maps</span>
                </a>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                Coordenadas: <strong className="font-mono text-slate-700">{activeSettings.lat.toFixed(5)}, {activeSettings.lng.toFixed(5)}</strong>
              </span>
              {!isEditing && (
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-800 font-semibold cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>{gpsLoading ? 'Obtendo GPS...' : 'Atualizar para minha localização atual'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
