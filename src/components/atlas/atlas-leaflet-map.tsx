"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { AtlasPoint } from "@/types/database";

interface AtlasLeafletMapProps {
  points: AtlasPoint[];
  selectedId: string | null;
  onSelectPoint: (point: AtlasPoint) => void;
}

export function AtlasLeafletMap({
  points,
  selectedId,
  onSelectPoint,
}: AtlasLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-14.2, -51.9],
      zoom: 4,
      scrollWheelZoom: true,
    });

    const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    });

    const cleanLightLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 16,
      }
    );

    osmLayer.addTo(map);
    L.control
      .layers(
        {
          "OpenStreetMap (Detalhado)": osmLayer,
          "Mapa Editorial Claro": cleanLightLayer,
        },
        undefined,
        { position: "topright" }
      )
      .addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    for (const point of points) {
      const isSelected = point.id === selectedId;
      const marker = L.circleMarker([point.lat, point.lon], {
        radius: isSelected ? 10 : 7,
        color: isSelected ? "#0F2544" : "#ffffff",
        weight: isSelected ? 3 : 1.5,
        fillColor: point.cor || "#1E4D8C",
        fillOpacity: 0.92,
      });

      marker.bindTooltip(`${point.nome} (${point.cidade}/${point.uf})`, {
        direction: "top",
      });

      marker.on("click", () => {
        onSelectPoint(point);
      });

      marker.addTo(group);
    }
  }, [points, selectedId, onSelectPoint]);

  return (
    <div
      ref={containerRef}
      className="h-[460px] w-full rounded-lg border border-slate-200 bg-slate-100 z-0"
    />
  );
}
