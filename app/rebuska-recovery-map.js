'use client';

import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { localities, sectors } from '../lib/rebuska-territory.mjs';
import { statuses } from '../lib/rebuska-operations.mjs';

const bounds = [[10.304,-75.588],[10.492,-75.437]];
const colors = { available: '#08795c', scheduled: '#986008', active: '#2158a0', recovered: '#55418e', unavailable: '#a82e39' };
const safeCoordinates = ({ lat, lng }) => Number.isFinite(lat) && Number.isFinite(lng);
const point = ({ lat, lng }) => [lat, lng];

function popup(title, description) {
  const box = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = title;
  const detail = document.createElement('p');
  detail.textContent = description;
  box.append(name, detail);
  return box;
}

export default function RecoveryMap({ reports, locality, focus, draft, onSelect, onPick }) {
  const container = useRef(null);
  const map = useRef(null);
  const callbacks = useRef({ onSelect, onPick });
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => { callbacks.current = { onSelect, onPick }; }, [onSelect, onPick]);

  useEffect(() => {
    let active = true;
    let current;
    let observer;
    import('leaflet').then(({ default: L }) => {
      if (!active) return;
      current = L.map(container.current, { scrollWheelZoom: false, minZoom: 9, maxZoom: 19 }).fitBounds(bounds, { padding: [12, 12] });
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      });
      tiles.on('tileerror', () => { if (active) setStatus('El fondo del mapa no pudo cargar por completo. Puedes consultar los puntos desde la lista.'); });
      tiles.on('tileload', () => { if (active) setStatus(''); });
      tiles.addTo(current);
      current.on('click', ({ latlng }) => callbacks.current.onPick?.(latlng));
      map.current = { current, L, references: L.layerGroup().addTo(current), markers: L.layerGroup().addTo(current), draftMarker: L.layerGroup().addTo(current) };
      observer = new ResizeObserver(() => current.invalidateSize());
      observer.observe(container.current);
      setLoaded(true);
    }).catch(() => { if (active) setStatus('No se pudo cargar el mapa. Los reportes siguen disponibles en la lista.'); });
    return () => { active = false; observer?.disconnect(); current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    if (!loaded || !map.current) return;
    const { L, references, current } = map.current;
    references.clearLayers();
    const shown = sectors.filter(sector => !locality || sector.locality === locality);
    for (const sector of shown) {
      L.circleMarker(point(sector), { radius: 8, color: localities[sector.locality].color, weight: 3, fillColor: '#fff', fillOpacity: 1 })
        .bindPopup(popup(sector.name, 'Referencia territorial · ' + localities[sector.locality].title)).addTo(references);
    }
    if (!locality) current.fitBounds(bounds, { animate: false });
    else if (shown.length === 1) current.setView(point(shown[0]), 13, { animate: false });
    else current.fitBounds(shown.map(point), { maxZoom: 13, padding: [45, 45], animate: false });
  }, [loaded, locality]);

  useEffect(() => {
    if (!loaded || !map.current) return;
    const { L, markers } = map.current;
    markers.clearLayers();
    for (const report of reports.filter(safeCoordinates)) {
      const icon = L.divIcon({
        className: 'rb-recovery-marker',
        html: '<span style="background:' + (colors[report.status] || '#364b42') + '"></span>',
        iconSize: [28, 32], iconAnchor: [14, 26], popupAnchor: [0, -24],
      });
      L.marker(point(report), { icon, title: report.location, alt: report.location, bubblingMouseEvents: false })
        .bindPopup(popup(report.location, statuses[report.status] || 'Reporte de recuperación'))
        .on('click', () => callbacks.current.onSelect?.(report.id)).addTo(markers);
    }
  }, [loaded, reports]);

  useEffect(() => {
    if (!loaded || !map.current || !focus || !safeCoordinates(focus)) return;
    const { current, markers } = map.current;
    current.setView(point(focus), Math.max(current.getZoom(), 15), { animate: false });
    markers.eachLayer(marker => {
      if (marker.getLatLng().equals(point(focus))) marker.openPopup();
    });
  }, [loaded, focus]);

  useEffect(() => {
    if (!loaded || !map.current) return;
    const { L, draftMarker } = map.current;
    draftMarker.clearLayers();
    if (draft && safeCoordinates(draft)) {
      L.circleMarker(point(draft), { radius: 10, weight: 3, color: '#182c4b', fillColor: '#75baff', fillOpacity: 1 })
        .bindTooltip('Ubicación del nuevo reporte').addTo(draftMarker);
    }
  }, [loaded, draft]);

  return <>
    <div ref={container} className="rb-recovery-map" role="region" aria-label="Mapa interactivo de Cartagena" />
    {status && <p role="status" className="rb-recovery-map-status">{status}</p>}
  </>;
}
