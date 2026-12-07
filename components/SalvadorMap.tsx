'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  AdvancedMarkerProps,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Crosshair,
  Loader2,
  LocateFixed,
  LocateOff,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
  User,
  X,
} from 'lucide-react';
import {
  MacroZone,
  SALVADOR_NEIGHBORHOODS,
  haversineDistanceKm,
} from '@/lib/salvador-neighborhoods';
import { NeighborhoodSummary, TranquilityLevel } from '@/lib/tranquility';

interface SalvadorMapProps {
  summaries: NeighborhoodSummary[];
  selectedNeighborhoodName: string;
  searchedNeighborhoodName?: string | null;
  statusFilter: TranquilityLevel | 'Todos';
  googleMapsApiKey?: string;
  onSelectNeighborhood: (nome: string) => void;
  onClearSearchedNeighborhood?: () => void;
}

interface UserGpsPosition {
  lat: number;
  lng: number;
  accuracyMeters: number;
  updatedAtMs: number;
}

type GpsStatus = 'idle' | 'locating' | 'active' | 'error' | 'unsupported';

type CameraCommand =
  | { seq: number; kind: 'reset' }
  | { seq: number; kind: 'zoomIn' }
  | { seq: number; kind: 'zoomOut' }
  | { seq: number; kind: 'focusCoords'; lat: number; lng: number; zoom: number };

const SALVADOR_CENTER = { lat: -12.9714, lng: -38.5014 };
const SALVADOR_DEFAULT_ZOOM = 12;
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

function formatDistanceLabel(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.max(10, Math.round(distanceKm * 1000))} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

function getLevelMarkerPalette(level: TranquilityLevel) {
  switch (level) {
    case 'Alerta':
      return {
        badgeBg: 'bg-rose-600 text-white border-white',
        textClass: 'text-rose-600 dark:text-rose-400',
        pillBg: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
      };
    case 'Atenção':
      return {
        badgeBg: 'bg-amber-400 text-slate-950 border-white',
        textClass: 'text-amber-600 dark:text-amber-400',
        pillBg: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300',
      };
    case 'Tranquilo':
      return {
        badgeBg: 'bg-[#22C55E] text-[#1E40AF] border-white',
        textClass: 'text-[#16A34A] dark:text-[#34F59D]',
        pillBg: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300',
      };
    case 'Sem relatos':
    default:
      return {
        badgeBg: 'bg-[#1E40AF] text-white border-white',
        textClass: 'text-[#1E40AF] dark:text-[#CBD7F6]',
        pillBg: 'bg-[#EFF3FA] text-[#1E40AF] dark:bg-[#1E40AF]/80 dark:text-[#CBD7F6]',
      };
  }
}

interface NeighborhoodMarkerProps extends Omit<AdvancedMarkerProps, 'onClick'> {
  summary: NeighborhoodSummary;
  isSelected: boolean;
  isHovered: boolean;
  showLabel: boolean;
  onSelect: (
    summary: NeighborhoodSummary,
    marker: google.maps.marker.AdvancedMarkerElement | null
  ) => void;
  onHoverChange: (name: string | null) => void;
}

function NeighborhoodMarker({
  summary,
  isSelected,
  isHovered,
  showLabel,
  onSelect,
  onHoverChange,
  ...markerProps
}: NeighborhoodMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const { neighborhood, level, totalReports, tranquilityIndex } = summary;
  const palette = getLevelMarkerPalette(level);

  const sizeClass = isSelected
    ? 'h-7 w-7 scale-110 ring-4 ring-[#1E40AF]/35 shadow-md'
    : level === 'Alerta'
    ? 'h-6 w-6 ring-2 ring-rose-500/35 hover:scale-125 shadow-sm'
    : level === 'Atenção'
    ? 'h-5 w-5 hover:scale-125 shadow-sm'
    : level === 'Tranquilo'
    ? 'h-4 w-4 hover:scale-125 shadow-sm'
    : 'h-3 w-3 hover:scale-150 shadow-xs';

  return (
    <AdvancedMarker
      ref={markerRef}
      anchorLeft="-50%"
      anchorTop="-50%"
      clickable
      onClick={() => onSelect(summary, marker)}
      onMouseEnter={() => onHoverChange(neighborhood.nome)}
      onMouseLeave={() => onHoverChange(null)}
      title={`${neighborhood.nome} (${level} · ${totalReports} relatos · índice ${tranquilityIndex}/100)`}
      {...markerProps}
    >
      <div
        data-testid={`neighborhood-marker-${neighborhood.slug}`}
        className="relative flex flex-col items-center"
      >
        <span
          className={`flex items-center justify-center rounded-full border-2 transition-transform duration-150 ${sizeClass} ${palette.badgeBg}`}
        >
          {(totalReports > 0 || isSelected) && (
            <span className="font-mono text-[10px] font-bold leading-none tabular-nums">
              {totalReports}
            </span>
          )}
        </span>
        {(showLabel || isHovered) && (
          <span
            className={`pointer-events-none mt-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold leading-tight shadow-sm ${
              isSelected
                ? 'bg-[#1E40AF] text-white'
                : 'border border-[#D6E0F5] bg-white/95 text-[#1E40AF]'
            }`}
          >
            {neighborhood.nome}
          </span>
        )}
      </div>
    </AdvancedMarker>
  );
}

interface UserGpsMarkerProps {
  position: UserGpsPosition;
  nearestNeighborhoodName: string | null;
  nearestDistanceKm: number | null;
  infoOpen: boolean;
  onToggleInfo: () => void;
  onCloseInfo: () => void;
  onSelectNearestNeighborhood: () => void;
}

function UserGpsMarker({
  position,
  nearestNeighborhoodName,
  nearestDistanceKm,
  infoOpen,
  onToggleInfo,
  onCloseInfo,
  onSelectNearestNeighborhood,
}: UserGpsMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: position.lat, lng: position.lng }}
        zIndex={1500}
        anchorLeft="-50%"
        anchorTop="-86%"
        clickable
        onClick={onToggleInfo}
        title="Eu · Sua localização em tempo real via GPS"
      >
        <div
          data-testid="user-gps-marker"
          className="relative flex flex-col items-center select-none"
        >
          {/* Name "Eu" above the iconographic person badge */}
          <span className="mb-1 whitespace-nowrap rounded-full border-2 border-white bg-[#1E40AF] px-2.5 py-0.5 text-[11px] font-extrabold leading-none tracking-wide text-white shadow-[0_3px_10px_rgba(7,28,86,0.45)]">
            Eu
          </span>

          {/* Iconographic person figure inside live GPS pulse ring */}
          <span className="relative flex h-11 w-11 items-center justify-center">
            <span
              className="absolute inline-flex h-11 w-11 animate-ping rounded-full bg-[#1E40AF]/40"
              aria-hidden="true"
            />
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full border-[2.5px] border-white bg-gradient-to-b from-[#0C2978] to-[#1E40AF] text-white shadow-[0_6px_16px_rgba(7,28,86,0.52)]">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="currentColor"
                aria-hidden="true"
              >
                <circle cx="12" cy="7.5" r="3.75" />
                <path d="M5.25 19.5c0-3.45 3.02-5.75 6.75-5.75s6.75 2.3 6.75 5.75a.75.75 0 0 1-.75.75H6a.75.75 0 0 1-.75-.75Z" />
              </svg>
            </span>
          </span>

          {/* Ground anchor dot at exact GPS coordinate */}
          <span
            className="mt-0.5 h-2 w-2 rounded-full border border-white bg-[#1E40AF] shadow-sm"
            aria-hidden="true"
          />
        </div>
      </AdvancedMarker>

      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={onCloseInfo}
        >
          <div className="space-y-1.5 p-0.5 text-xs text-slate-800">
            <div className="flex items-center gap-1.5 font-bold text-[#1E40AF]">
              <User className="h-3.5 w-3.5 text-[#1E40AF]" aria-hidden="true" />
              <span>Eu (GPS em tempo real)</span>
            </div>
            <p className="font-mono text-[11px] text-slate-600">
              {position.lat.toFixed(5)}, {position.lng.toFixed(5)} · ±{Math.round(position.accuracyMeters)} m
            </p>
            {nearestNeighborhoodName && nearestDistanceKm !== null && (
              <p className="text-[11px] text-slate-700">
                Bairro mais próximo:{' '}
                <strong>{nearestNeighborhoodName}</strong> ({formatDistanceLabel(nearestDistanceKm)})
              </p>
            )}
            {nearestNeighborhoodName && (
              <button
                type="button"
                onClick={onSelectNearestNeighborhood}
                className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#1E40AF] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0C2978]"
              >
                <MapPin className="h-3 w-3" aria-hidden="true" />
                Ver {nearestNeighborhoodName}
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function UserAccuracyCircle({ position }: { position: UserGpsPosition }) {
  const map = useMap();
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.Circle) return;
    const circle = new google.maps.Circle({
      map,
      center: { lat: position.lat, lng: position.lng },
      radius: Math.min(Math.max(position.accuracyMeters, 15), 2000),
      strokeColor: '#1E40AF',
      strokeOpacity: 0.45,
      strokeWeight: 1.5,
      fillColor: '#1D367A',
      fillOpacity: 0.14,
      clickable: false,
      zIndex: 10,
    });
    circleRef.current = circle;
    return () => {
      circle.setMap(null);
      circleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useEffect(() => {
    if (!circleRef.current) return;
    circleRef.current.setCenter({ lat: position.lat, lng: position.lng });
    circleRef.current.setRadius(Math.min(Math.max(position.accuracyMeters, 15), 2000));
  }, [position.lat, position.lng, position.accuracyMeters]);

  return null;
}

interface MapControllerProps {
  cameraCommand: CameraCommand | null;
  selectedNeighborhoodLatLng: { lat: number; lng: number } | null;
  userGps: UserGpsPosition | null;
  followUserGps: boolean;
  skipNextNeighborhoodPanRef: React.MutableRefObject<boolean>;
  onStopFollowing: () => void;
  onZoomStateChange: (zoom: number) => void;
}

function MapController({
  cameraCommand,
  selectedNeighborhoodLatLng,
  userGps,
  followUserGps,
  skipNextNeighborhoodPanRef,
  onStopFollowing,
  onZoomStateChange,
}: MapControllerProps) {
  const map = useMap();
  const lastSeqRef = useRef<number>(0);
  const lastNeighborhoodCoordKeyRef = useRef<string>('');
  const lastFollowedGpsTsRef = useRef<number>(0);
  const userGpsUpdatedAtRef = useRef<number>(userGps?.updatedAtMs ?? 0);

  useEffect(() => {
    userGpsUpdatedAtRef.current = userGps?.updatedAtMs ?? 0;
  }, [userGps?.updatedAtMs]);

  useEffect(() => {
    if (!map) return;
    const zoomListener = map.addListener('zoom_changed', () => {
      const z = map.getZoom();
      if (typeof z === 'number') {
        onZoomStateChange(z);
      }
    });
    const dragListener = map.addListener('dragstart', () => {
      onStopFollowing();
    });
    return () => {
      zoomListener.remove();
      dragListener.remove();
    };
  }, [map, onStopFollowing, onZoomStateChange]);

  useEffect(() => {
    if (!map || !cameraCommand || cameraCommand.seq === lastSeqRef.current) return;
    lastSeqRef.current = cameraCommand.seq;

    if (cameraCommand.kind === 'reset') {
      map.panTo(SALVADOR_CENTER);
      map.setZoom(SALVADOR_DEFAULT_ZOOM);
    } else if (cameraCommand.kind === 'zoomIn') {
      const current = map.getZoom() ?? SALVADOR_DEFAULT_ZOOM;
      map.setZoom(Math.min(18, current + 1));
    } else if (cameraCommand.kind === 'zoomOut') {
      const current = map.getZoom() ?? SALVADOR_DEFAULT_ZOOM;
      map.setZoom(Math.max(10, current - 1));
    } else if (cameraCommand.kind === 'focusCoords') {
      if (userGpsUpdatedAtRef.current > 0) {
        lastFollowedGpsTsRef.current = userGpsUpdatedAtRef.current;
      }
      map.panTo({ lat: cameraCommand.lat, lng: cameraCommand.lng });
      map.setZoom(cameraCommand.zoom);
    }
  }, [map, cameraCommand]);

  useEffect(() => {
    if (!map || !followUserGps || !userGps) return;
    if (userGps.updatedAtMs === lastFollowedGpsTsRef.current) return;
    lastFollowedGpsTsRef.current = userGps.updatedAtMs;
    map.panTo({ lat: userGps.lat, lng: userGps.lng });
  }, [map, followUserGps, userGps]);

  useEffect(() => {
    if (!map || !selectedNeighborhoodLatLng) return;
    const coordKey = `${selectedNeighborhoodLatLng.lat.toFixed(5)},${selectedNeighborhoodLatLng.lng.toFixed(5)}`;
    if (!lastNeighborhoodCoordKeyRef.current) {
      lastNeighborhoodCoordKeyRef.current = coordKey;
      skipNextNeighborhoodPanRef.current = false;
      return;
    }
    if (coordKey === lastNeighborhoodCoordKeyRef.current) return;
    lastNeighborhoodCoordKeyRef.current = coordKey;

    if (skipNextNeighborhoodPanRef.current) {
      skipNextNeighborhoodPanRef.current = false;
      return;
    }

    onStopFollowing();
    map.panTo(selectedNeighborhoodLatLng);
    const currentZoom = map.getZoom() ?? SALVADOR_DEFAULT_ZOOM;
    if (currentZoom < 13) {
      map.setZoom(13);
    }
  }, [map, selectedNeighborhoodLatLng, onStopFollowing, skipNextNeighborhoodPanRef]);

  return null;
}

interface GoogleSalvadorCanvasProps {
  sortedSummaries: NeighborhoodSummary[];
  selectedNeighborhoodName: string;
  selectedNeighborhoodLatLng: { lat: number; lng: number } | null;
  cameraCommand: CameraCommand | null;
  userGps: UserGpsPosition | null;
  followUserGps: boolean;
  skipNextNeighborhoodPanRef: React.MutableRefObject<boolean>;
  nearestInfo: { name: string; distanceKm: number } | null;
  userInfoOpen: boolean;
  onStopFollowing: () => void;
  onToggleUserInfo: () => void;
  onCloseUserInfo: () => void;
  onSelectNeighborhood: (nome: string) => void;
  onZoomStateChange: (zoom: number) => void;
}

function GoogleSalvadorCanvas({
  sortedSummaries,
  selectedNeighborhoodName,
  selectedNeighborhoodLatLng,
  cameraCommand,
  userGps,
  followUserGps,
  skipNextNeighborhoodPanRef,
  nearestInfo,
  userInfoOpen,
  onStopFollowing,
  onToggleUserInfo,
  onCloseUserInfo,
  onSelectNeighborhood,
  onZoomStateChange,
}: GoogleSalvadorCanvasProps) {
  const apiStatus = useApiLoadingStatus();
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const [activeInfoSummary, setActiveInfoSummary] = useState<NeighborhoodSummary | null>(null);
  const [activeInfoMarker, setActiveInfoMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const handleMarkerSelect = useCallback(
    (
      summary: NeighborhoodSummary,
      marker: google.maps.marker.AdvancedMarkerElement | null
    ) => {
      onSelectNeighborhood(summary.neighborhood.nome);
      setActiveInfoSummary(summary);
      setActiveInfoMarker(marker);
    },
    [onSelectNeighborhood]
  );

  const liveActiveSummary = useMemo(() => {
    if (!activeInfoSummary) return null;
    return (
      sortedSummaries.find(
        (s) => s.neighborhood.nome === activeInfoSummary.neighborhood.nome
      ) ?? activeInfoSummary
    );
  }, [activeInfoSummary, sortedSummaries]);

  const hoveredSummary = useMemo(() => {
    if (!hoveredName) return null;
    return sortedSummaries.find((s) => s.neighborhood.nome === hoveredName) ?? null;
  }, [hoveredName, sortedSummaries]);

  if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#EFF3FA] p-6 text-center text-sm text-[#1E40AF] dark:bg-[#1E40AF] dark:text-[#E8EEFA]">
        <AlertTriangle className="h-6 w-6 text-amber-500" aria-hidden="true" />
        <p className="font-semibold">
          Não foi possível carregar os blocos do Google Maps neste momento.
        </p>
        <p className="max-w-md text-xs text-slate-600 dark:text-[#CBD7F6]">
          Verifique sua conexão ou as restrições/cota da chave da API do Google Maps Platform.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      {apiStatus !== APILoadingStatus.LOADED && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#EFF3FA]/85 backdrop-blur-[1px] dark:bg-[#1E40AF]/85">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D6E0F5] bg-white px-4 py-2 text-xs font-semibold text-[#1E40AF] shadow-sm dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-white">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1E40AF] dark:text-[#34F59D]" />
            <span>Carregando mapa de Salvador...</span>
          </div>
        </div>
      )}

      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={SALVADOR_CENTER}
        defaultZoom={SALVADOR_DEFAULT_ZOOM}
        gestureHandling="greedy"
        disableDefaultUI
        clickableIcons={false}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ width: '100%', height: '100%' }}
      >
        <MapController
          cameraCommand={cameraCommand}
          selectedNeighborhoodLatLng={selectedNeighborhoodLatLng}
          userGps={userGps}
          followUserGps={followUserGps}
          skipNextNeighborhoodPanRef={skipNextNeighborhoodPanRef}
          onStopFollowing={onStopFollowing}
          onZoomStateChange={onZoomStateChange}
        />

        {sortedSummaries.map((summary, idx) => {
          const isSelected = summary.neighborhood.nome === selectedNeighborhoodName;
          const isHovered = summary.neighborhood.nome === hoveredName;
          let zIndex = idx + 1;
          if (summary.level === 'Alerta') zIndex = 400 + idx;
          else if (summary.level === 'Atenção') zIndex = 250 + idx;
          if (isHovered) zIndex = 999;
          if (isSelected) zIndex = 1000;

          const showLabel = isSelected || sortedSummaries.length <= 16;

          return (
            <NeighborhoodMarker
              key={summary.neighborhood.slug}
              summary={summary}
              position={{
                lat: summary.neighborhood.lat,
                lng: summary.neighborhood.lng,
              }}
              zIndex={zIndex}
              isSelected={isSelected}
              isHovered={isHovered}
              showLabel={showLabel}
              onSelect={handleMarkerSelect}
              onHoverChange={setHoveredName}
            />
          );
        })}

        {userGps && (
          <>
            <UserAccuracyCircle position={userGps} />
            <UserGpsMarker
              position={userGps}
              nearestNeighborhoodName={nearestInfo?.name ?? null}
              nearestDistanceKm={nearestInfo?.distanceKm ?? null}
              infoOpen={userInfoOpen}
              onToggleInfo={onToggleUserInfo}
              onCloseInfo={onCloseUserInfo}
              onSelectNearestNeighborhood={() => {
                if (nearestInfo) {
                  onSelectNeighborhood(nearestInfo.name);
                  onCloseUserInfo();
                }
              }}
            />
          </>
        )}

        {liveActiveSummary && activeInfoMarker && (
          <InfoWindow
            anchor={activeInfoMarker}
            maxWidth={260}
            onCloseClick={() => {
              setActiveInfoSummary(null);
              setActiveInfoMarker(null);
            }}
          >
            <div className="space-y-1.5 p-0.5 text-xs text-slate-800">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-[#1E40AF]">
                    {liveActiveSummary.neighborhood.nome}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {liveActiveSummary.neighborhood.zona}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    getLevelMarkerPalette(liveActiveSummary.level).pillBg
                  }`}
                >
                  {liveActiveSummary.level}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-700 tabular-nums">
                <span>Índice {liveActiveSummary.tranquilityIndex}/100</span>
                <span aria-hidden="true">·</span>
                <span>{liveActiveSummary.totalReports} relatos</span>
                <span aria-hidden="true">·</span>
                <span>{liveActiveSummary.totalPoints} pts</span>
              </div>
              {userGps && (
                <p className="text-[11px] text-[#1E40AF]">
                  Distância do seu GPS:{' '}
                  <strong>
                    {formatDistanceLabel(
                      haversineDistanceKm(
                        userGps.lat,
                        userGps.lng,
                        liveActiveSummary.neighborhood.lat,
                        liveActiveSummary.neighborhood.lng
                      )
                    )}
                  </strong>
                </p>
              )}
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {hoveredSummary && (
        <div className="pointer-events-none absolute right-3 top-3 z-20 w-56 rounded-xl border border-[#D6E0F5] bg-white/95 p-3 shadow-lg backdrop-blur-sm dark:border-[#1D367A] dark:bg-[#1E40AF]/95">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-display text-sm font-bold text-[#1E40AF] dark:text-white">
                {hoveredSummary.neighborhood.nome}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#A3B6EB]">
                {hoveredSummary.neighborhood.zona}
              </p>
            </div>
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                getLevelMarkerPalette(hoveredSummary.level).textClass
              }`}
            >
              {hoveredSummary.level}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-600 tabular-nums dark:text-[#CBD7F6]">
            <span>Índice {hoveredSummary.tranquilityIndex}/100</span>
            <span aria-hidden="true">·</span>
            <span>{hoveredSummary.totalReports} relatos</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function SalvadorMap({
  summaries,
  selectedNeighborhoodName,
  searchedNeighborhoodName = null,
  statusFilter,
  googleMapsApiKey = '',
  onSelectNeighborhood,
  onClearSearchedNeighborhood,
}: SalvadorMapProps) {
  const [currentZoom, setCurrentZoom] = useState<number>(SALVADOR_DEFAULT_ZOOM);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const commandSeqRef = useRef<number>(0);

  const [userGps, setUserGps] = useState<UserGpsPosition | null>(null);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>('idle');
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [userInfoOpen, setUserInfoOpen] = useState<boolean>(false);
  const [followUserGps, setFollowUserGps] = useState<boolean>(true);
  const watchIdRef = useRef<number | null>(null);
  const trackingSessionRef = useRef<number>(0);
  const hasFixInSessionRef = useRef<boolean>(false);
  const autoCenterNextFixRef = useRef<boolean>(false);
  const skipNextNeighborhoodPanRef = useRef<boolean>(false);
  const selectedNeighborhoodNameRef = useRef<string>(selectedNeighborhoodName);

  useEffect(() => {
    selectedNeighborhoodNameRef.current = selectedNeighborhoodName;
  }, [selectedNeighborhoodName]);

  const issueCameraCommand = useCallback(
    (
      payload:
        | { kind: 'reset' }
        | { kind: 'zoomIn' }
        | { kind: 'zoomOut' }
        | { kind: 'focusCoords'; lat: number; lng: number; zoom: number }
    ) => {
      const seq = ++commandSeqRef.current;
      setCameraCommand({ ...payload, seq });
    },
    []
  );

  const visibleSummaries = useMemo(() => {
    if (searchedNeighborhoodName) {
      return summaries.filter(
        (s) => s.neighborhood.nome === searchedNeighborhoodName
      );
    }
    return summaries.filter((s) => {
      if (s.totalReports <= 0) return false;
      if (statusFilter !== 'Todos' && s.level !== statusFilter) return false;
      return true;
    });
  }, [summaries, searchedNeighborhoodName, statusFilter]);

  const sortedSummaries = useMemo(() => {
    return [...visibleSummaries].sort(
      (a, b) => b.neighborhood.lat - a.neighborhood.lat
    );
  }, [visibleSummaries]);

  const selectedNeighborhoodLatLng = useMemo(() => {
    const targetName = searchedNeighborhoodName || selectedNeighborhoodName;
    const found = summaries.find((s) => s.neighborhood.nome === targetName);
    if (!found) return null;
    return { lat: found.neighborhood.lat, lng: found.neighborhood.lng };
  }, [summaries, searchedNeighborhoodName, selectedNeighborhoodName]);

  const nearestNeighborhood = useMemo(() => {
    if (!userGps) return null;
    let best: { name: string; zona: MacroZone; distanceKm: number; level: TranquilityLevel } | null = null;
    for (const summary of summaries) {
      const dist = haversineDistanceKm(
        userGps.lat,
        userGps.lng,
        summary.neighborhood.lat,
        summary.neighborhood.lng
      );
      if (!best || dist < best.distanceKm) {
        best = {
          name: summary.neighborhood.nome,
          zona: summary.neighborhood.zona,
          distanceKm: dist,
          level: summary.level,
        };
      }
    }
    return best;
  }, [userGps, summaries]);

  const distanceFromSalvadorCenterKm = useMemo(() => {
    if (!userGps) return null;
    return haversineDistanceKm(
      userGps.lat,
      userGps.lng,
      SALVADOR_CENTER.lat,
      SALVADOR_CENTER.lng
    );
  }, [userGps]);

  const stopGpsWatch = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      'geolocation' in navigator &&
      watchIdRef.current !== null
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const handleStopFollowing = useCallback(() => {
    setFollowUserGps(false);
  }, []);

  const handleGpsSuccess = useCallback(
    (pos: GeolocationPosition, focusAndSelectNearest: boolean, sessionId: number) => {
      if (trackingSessionRef.current !== sessionId) return;

      hasFixInSessionRef.current = true;
      const nextPos: UserGpsPosition = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracyMeters: pos.coords.accuracy || 25,
        updatedAtMs: Date.now(),
      };
      setUserGps(nextPos);
      setGpsStatus('active');
      setGpsError(null);

      if (focusAndSelectNearest || autoCenterNextFixRef.current) {
        autoCenterNextFixRef.current = false;
        setFollowUserGps(true);
        issueCameraCommand({
          kind: 'focusCoords',
          lat: nextPos.lat,
          lng: nextPos.lng,
          zoom: 15,
        });

        let closestName: string | null = null;
        let closestDist = Infinity;
        for (const n of SALVADOR_NEIGHBORHOODS) {
          const d = haversineDistanceKm(nextPos.lat, nextPos.lng, n.lat, n.lng);
          if (d < closestDist) {
            closestDist = d;
            closestName = n.nome;
          }
        }
        if (
          closestName &&
          closestDist <= 15 &&
          closestName !== selectedNeighborhoodNameRef.current
        ) {
          skipNextNeighborhoodPanRef.current = true;
          onSelectNeighborhood(closestName);
        }
      }
    },
    [issueCameraCommand, onSelectNeighborhood]
  );

  const handleGpsFailure = useCallback(
    (err: GeolocationPositionError, sessionId: number) => {
      if (trackingSessionRef.current !== sessionId) return;

      const isPermissionDenied = err.code === err.PERMISSION_DENIED;
      if (!isPermissionDenied && hasFixInSessionRef.current) {
        // Keep active live GPS tracking if watchPosition already delivered a valid fix
        return;
      }

      autoCenterNextFixRef.current = false;
      if (isPermissionDenied) {
        trackingSessionRef.current += 1;
        stopGpsWatch();
        setUserGps(null);
        setUserInfoOpen(false);
        setFollowUserGps(false);
      }

      setGpsStatus('error');
      if (isPermissionDenied) {
        setGpsError(
          'Permissão de localização negada. Libere o GPS no navegador para mostrar sua posição em tempo real.'
        );
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        setGpsError('Sinal de GPS indisponível neste aparelho no momento.');
      } else {
        setGpsError('Tempo esgotado ao buscar o GPS. Toque em tentar novamente.');
      }
    },
    [stopGpsWatch]
  );

  const startGpsTracking = useCallback(
    (focusAndSelectNearest: boolean) => {
      if (typeof window === 'undefined' || !('geolocation' in navigator)) {
        setGpsStatus('unsupported');
        setGpsError('Geolocalização não é suportada neste navegador.');
        return;
      }

      const sessionId = ++trackingSessionRef.current;
      hasFixInSessionRef.current = false;
      stopGpsWatch();

      setGpsStatus('locating');
      setGpsError(null);
      autoCenterNextFixRef.current = focusAndSelectNearest;
      if (focusAndSelectNearest) {
        setFollowUserGps(true);
      }

      // First try high accuracy, with automatic standard-accuracy fallback if indoor/Wi-Fi times out
      navigator.geolocation.getCurrentPosition(
        (pos) => handleGpsSuccess(pos, focusAndSelectNearest, sessionId),
        (err) => {
          if (trackingSessionRef.current !== sessionId) return;
          if (err.code === err.PERMISSION_DENIED) {
            handleGpsFailure(err, sessionId);
            return;
          }
          if (hasFixInSessionRef.current) return;
          navigator.geolocation.getCurrentPosition(
            (fallbackPos) => handleGpsSuccess(fallbackPos, focusAndSelectNearest, sessionId),
            (fallbackErr) => handleGpsFailure(fallbackErr, sessionId),
            { enableHighAccuracy: false, timeout: 15_000, maximumAge: 30_000 }
          );
        },
        { enableHighAccuracy: true, timeout: 8_000, maximumAge: 10_000 }
      );

      const startWatch = (highAccuracy: boolean) => {
        if (trackingSessionRef.current !== sessionId) return;
        stopGpsWatch();
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => handleGpsSuccess(pos, false, sessionId),
          (err) => {
            if (trackingSessionRef.current !== sessionId) return;
            if (err.code === err.PERMISSION_DENIED) {
              handleGpsFailure(err, sessionId);
              return;
            }
            if (highAccuracy) {
              startWatch(false);
            }
          },
          {
            enableHighAccuracy: highAccuracy,
            timeout: highAccuracy ? 15_000 : 25_000,
            maximumAge: highAccuracy ? 3_000 : 10_000,
          }
        );
      };

      startWatch(true);
    },
    [handleGpsFailure, handleGpsSuccess, stopGpsWatch]
  );

  const handleToggleGpsOff = useCallback(() => {
    trackingSessionRef.current += 1;
    hasFixInSessionRef.current = false;
    autoCenterNextFixRef.current = false;
    stopGpsWatch();
    setUserGps(null);
    setFollowUserGps(false);
    setGpsStatus('idle');
    setGpsError(null);
    setUserInfoOpen(false);
  }, [stopGpsWatch]);

  // Request mobile/browser GPS permission on mount and react immediately if permission changes
  useEffect(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      return;
    }
    let cancelled = false;
    let permissionStatus: PermissionStatus | null = null;
    const handlePermChange = () => {
      if (cancelled) return;
      if (permissionStatus?.state === 'granted') {
        startGpsTracking(true);
      } else if (permissionStatus?.state === 'denied') {
        trackingSessionRef.current += 1;
        hasFixInSessionRef.current = false;
        autoCenterNextFixRef.current = false;
        stopGpsWatch();
        setUserGps(null);
        setUserInfoOpen(false);
        setFollowUserGps(false);
        setGpsStatus('error');
        setGpsError(
          'Permissão de localização negada. Libere o GPS no navegador para mostrar sua posição em tempo real.'
        );
      }
    };

    void Promise.resolve().then(() => {
      if (!cancelled) {
        startGpsTracking(true);
      }
    });

    if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
      void navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (cancelled) return;
          permissionStatus = status;
          status.addEventListener('change', handlePermChange);
        })
        .catch(() => {
          // Permissions API optional across browsers
        });
    }

    return () => {
      cancelled = true;
      trackingSessionRef.current += 1;
      permissionStatus?.removeEventListener('change', handlePermChange);
      stopGpsWatch();
    };
  }, [startGpsTracking, stopGpsWatch]);

  const isOutsideSalvador =
    distanceFromSalvadorCenterKm !== null && distanceFromSalvadorCenterKm > 35;

  return (
    <section
      id="mapa"
      aria-label="Mapa interativo de tranquilidade dos bairros de Salvador com GPS"
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#D6E0F5] bg-white shadow-[0_8px_28px_rgba(7,28,86,0.06)] dark:border-[#1D367A] dark:bg-[#1E40AF]"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 bg-[#1E40AF] px-5 py-3.5 text-white sm:flex-nowrap">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-white">
            Mapa de Salvador
          </h2>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="gps-locate-button"
            onClick={() => {
              if (gpsStatus === 'active' && userGps) {
                setFollowUserGps(true);
                issueCameraCommand({
                  kind: 'focusCoords',
                  lat: userGps.lat,
                  lng: userGps.lng,
                  zoom: 15,
                });
                setUserInfoOpen(true);
                if (
                  nearestNeighborhood &&
                  nearestNeighborhood.distanceKm <= 15 &&
                  nearestNeighborhood.name !== selectedNeighborhoodNameRef.current
                ) {
                  skipNextNeighborhoodPanRef.current = true;
                  onSelectNeighborhood(nearestNeighborhood.name);
                }
              } else {
                startGpsTracking(true);
              }
            }}
            aria-label={
              gpsStatus === 'active'
                ? 'Centralizar mapa na minha localização GPS'
                : 'Identificar minha localização via GPS'
            }
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
              gpsStatus === 'active'
                ? 'bg-white text-[#1E40AF] hover:bg-[#EFF3FA]'
                : 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {gpsStatus === 'locating' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {gpsStatus === 'locating'
                ? 'GPS...'
                : gpsStatus === 'active'
                ? 'Eu (GPS)'
                : 'GPS'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => issueCameraCommand({ kind: 'zoomOut' })}
            disabled={currentZoom <= 10}
            aria-label="Diminuir zoom do mapa"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => issueCameraCommand({ kind: 'zoomIn' })}
            disabled={currentZoom >= 18}
            aria-label="Aumentar zoom do mapa"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setFollowUserGps(false);
              onClearSearchedNeighborhood?.();
              issueCameraCommand({ kind: 'reset' });
            }}
            aria-label="Centralizar mapa em Salvador"
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#22C55E] px-3 text-xs font-semibold text-[#1E40AF] transition-colors hover:bg-[#1EB354]"
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Salvador</span>
          </button>
        </div>
      </div>

      {/* Searched Neighborhood Active Banner */}
      {searchedNeighborhoodName && (
        <div
          data-testid="searched-neighborhood-banner"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6E0F5] bg-[#EFF3FA] px-4 py-2 text-xs text-[#1E40AF] dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#E8EEFA]"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Search className="h-3.5 w-3.5 text-[#1E40AF] dark:text-[#34F59D]" aria-hidden="true" />
            <span>
              Bairro: <strong>{searchedNeighborhoodName}</strong>
            </span>
          </span>
          {onClearSearchedNeighborhood && (
            <button
              type="button"
              data-testid="clear-searched-neighborhood"
              onClick={onClearSearchedNeighborhood}
              className="inline-flex items-center gap-1 rounded-full border border-[#BFCDE9] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#1E40AF] hover:bg-[#F5F8FD] dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-white"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Limpar
            </button>
          )}
        </div>
      )}

      {/* Live GPS Status Banner */}
      {gpsStatus === 'active' && userGps && nearestNeighborhood && (
        <div
          data-testid="gps-status-strip"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6E0F5] bg-[#EFF3FA] px-4 py-2 text-xs text-[#1E40AF] dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#E8EEFA]"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[#1E40AF] ring-4 ring-[#1E40AF]/20 dark:bg-[#34F59D] dark:ring-[#34F59D]/25" />
            <span>
              {isOutsideSalvador && distanceFromSalvadorCenterKm !== null ? (
                <>
                  GPS: <strong>{distanceFromSalvadorCenterKm.toFixed(0)} km</strong> ·{' '}
                  <strong>{nearestNeighborhood.name}</strong>
                </>
              ) : (
                <>
                  GPS: <strong>{nearestNeighborhood.name}</strong> ({formatDistanceLabel(nearestNeighborhood.distanceKm)})
                </>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFollowUserGps(true);
                issueCameraCommand({
                  kind: 'focusCoords',
                  lat: userGps.lat,
                  lng: userGps.lng,
                  zoom: 15,
                });
                if (
                  nearestNeighborhood.distanceKm <= 15 &&
                  nearestNeighborhood.name !== selectedNeighborhoodNameRef.current
                ) {
                  skipNextNeighborhoodPanRef.current = true;
                  onSelectNeighborhood(nearestNeighborhood.name);
                }
              }}
              className="rounded-full bg-[#1E40AF] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#0C2978] dark:bg-[#22C55E] dark:text-[#1E40AF]"
            >
              Focar
            </button>
            <button
              type="button"
              onClick={handleToggleGpsOff}
              aria-label="Desativar rastreamento GPS"
              className="inline-flex items-center gap-1 rounded-full border border-[#BFCDE9] px-2 py-0.5 text-[11px] font-medium text-[#1E40AF] hover:bg-white dark:border-[#24418F] dark:text-[#CBD7F6] dark:hover:bg-[#0C2978]"
            >
              <LocateOff className="h-3 w-3" aria-hidden="true" />
              Pausar
            </button>
          </div>
        </div>
      )}

      {(gpsStatus === 'error' || gpsStatus === 'unsupported') && gpsError && (
        <div
          role="status"
          data-testid="gps-error-strip"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <span>{gpsError}</span>
          {gpsStatus === 'error' && (
            <button
              type="button"
              onClick={() => startGpsTracking(true)}
              className="font-semibold underline underline-offset-2"
            >
              Tentar novamente
            </button>
          )}
        </div>
      )}

      {/* Map Viewport (explicit non-zero height required by CF2) */}
      <div className="relative h-[440px] w-full flex-1 bg-[#EFF3FA] lg:h-[480px] dark:bg-[#1E40AF]">
        {googleMapsApiKey ? (
          <APIProvider
            apiKey={googleMapsApiKey}
            language="pt-BR"
            region="BR"
            libraries={['marker']}
          >
            <GoogleSalvadorCanvas
              sortedSummaries={sortedSummaries}
              selectedNeighborhoodName={selectedNeighborhoodName}
              selectedNeighborhoodLatLng={selectedNeighborhoodLatLng}
              cameraCommand={cameraCommand}
              userGps={userGps}
              followUserGps={followUserGps}
              skipNextNeighborhoodPanRef={skipNextNeighborhoodPanRef}
              nearestInfo={
                nearestNeighborhood
                  ? {
                      name: nearestNeighborhood.name,
                      distanceKm: nearestNeighborhood.distanceKm,
                    }
                  : null
              }
              userInfoOpen={userInfoOpen}
              onStopFollowing={handleStopFollowing}
              onToggleUserInfo={() => setUserInfoOpen((prev) => !prev)}
              onCloseUserInfo={() => setUserInfoOpen(false)}
              onSelectNeighborhood={onSelectNeighborhood}
              onZoomStateChange={setCurrentZoom}
            />
          </APIProvider>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-[#1E40AF] dark:text-[#E8EEFA]">
            <AlertTriangle className="h-6 w-6 text-amber-500" aria-hidden="true" />
            <p className="font-semibold">Mapa do Google aguardando configuração da chave de API.</p>
            <p className="max-w-md text-xs text-slate-600 dark:text-[#CBD7F6]">
              Configure a variável de ambiente do Google Maps Platform para exibir o mapa interativo de Salvador.
            </p>
          </div>
        )}

        {/* Quick GPS callout when GPS has not been activated yet */}
        {gpsStatus === 'idle' && googleMapsApiKey && (
          <button
            type="button"
            data-testid="gps-idle-callout"
            onClick={() => startGpsTracking(true)}
            className="absolute left-3 top-3 z-10 inline-flex items-center gap-2 rounded-full border border-[#D6E0F5] bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#1E40AF] shadow-lg backdrop-blur-sm transition-transform hover:scale-[1.02] hover:bg-white dark:border-[#1D367A] dark:bg-[#1E40AF]/95 dark:text-white"
          >
            <Navigation className="h-3.5 w-3.5 text-[#1E40AF] dark:text-[#34F59D]" aria-hidden="true" />
            <span>Meu GPS</span>
          </button>
        )}
      </div>

      {/* Explicit Color Legend: Azul (0) | Verde (1-3) | Amarelo (4-8) | Vermelho (>=9) */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#D6E0F5] bg-[#F5F8FD] px-5 py-3 text-xs text-[#1E40AF]/80 dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#CBD7F6]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="map-color-legend">
          <div className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 shrink-0 rounded-full bg-[#1E40AF]" aria-hidden="true" />
            <span>Azul · Sem risco informado</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 shrink-0 rounded-full bg-[#22C55E]" aria-hidden="true" />
            <span>Verde · Risco baixo</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-3.5 w-3.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
            <span>Amarelo · Risco moderado</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-4 w-4 shrink-0 rounded-full bg-rose-600 ring-2 ring-rose-500/35" aria-hidden="true" />
            <span>Vermelho · Risco alto</span>
          </div>
        </div>
        <span className="font-mono text-xs font-semibold tabular-nums text-[#1E40AF]/70 dark:text-[#A3B6EB]">
          {searchedNeighborhoodName
            ? '1 bairro'
            : `${visibleSummaries.length} ativos`}
        </span>
      </div>
    </section>
  );
}
