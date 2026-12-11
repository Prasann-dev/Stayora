import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { formatDistance } from '../utils/formatters.js';
import './NeighborhoodMap.css';

function escapeHtml(text) {
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export default function NeighborhoodMap({
  origin,
  pgName,
  pois = [],
  categoryMeta = {},
  selectedPoiId = null,
  onSelectPoi,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const markerMapRef = useRef(new Map());

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [origin.lat, origin.lng],
      zoom: 15,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      markerMapRef.current.clear();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [origin.lat, origin.lng]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markerMapRef.current.clear();

    const pgIcon = L.divIcon({
      className: 'stayora-leaflet-pg-pin',
      html: '<span>PG</span>',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    });

    L.marker([origin.lat, origin.lng], { icon: pgIcon, zIndexOffset: 500 })
      .bindPopup(`<strong>${escapeHtml(pgName)}</strong><br/>PG Residence`)
      .addTo(group);

    const boundsPoints = [[origin.lat, origin.lng]];

    for (const poi of pois) {
      const meta = categoryMeta[poi.category] || { label: 'Nearby', color: '#2563eb' };
      const isSelected = poi.id === selectedPoiId;
      const marker = L.circleMarker([poi.lat, poi.lng], {
        radius: isSelected ? 9 : 7,
        color: '#ffffff',
        weight: isSelected ? 3 : 2,
        fillColor: meta.color,
        fillOpacity: 0.94,
      });

      const distanceText = formatDistance(poi.distanceKm);
      const addrLine = poi.address ? `<br/><small>${escapeHtml(poi.address)}</small>` : '';
      marker.bindPopup(
        `<strong>${escapeHtml(poi.name)}</strong><br/>${escapeHtml(meta.label)} · ${escapeHtml(
          distanceText
        )} away${addrLine}`
      );
      marker.on('click', () => {
        if (onSelectPoi) onSelectPoi(poi);
      });

      marker.addTo(group);
      markerMapRef.current.set(poi.id, marker);
      boundsPoints.push([poi.lat, poi.lng]);
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, { padding: [30, 30], maxZoom: 16 });
    } else {
      map.setView([origin.lat, origin.lng], 15);
    }
  }, [origin.lat, origin.lng, pgName, pois, categoryMeta, onSelectPoi]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !selectedPoiId) return;
    const marker = markerMapRef.current.get(selectedPoiId);
    if (!marker || (group && !group.hasLayer(marker))) return;

    const latLng = marker.getLatLng();
    map.setView(latLng, Math.max(map.getZoom(), 15), { animate: true });
    marker.openPopup();
    marker.setStyle({ radius: 10, weight: 3 });

    return () => {
      if (layerGroupRef.current?.hasLayer(marker)) {
        marker.setStyle({ radius: 7, weight: 2 });
      }
    };
  }, [selectedPoiId]);

  return (
    <div
      ref={containerRef}
      className="neighborhood-leaflet-map"
      role="region"
      aria-label={`Interactive neighborhood map around ${pgName}`}
    />
  );
}
