"use client";

import React, { useEffect, useState } from "react";
import { CloudSun, RefreshCw, Thermometer, MapPin } from "lucide-react";
import { ClimaInfo } from "@/types";

export function ClimaWidget() {
  const [clima, setClima] = useState<ClimaInfo>({
    temperatura: 0,
    descripcion: "Cargando clima...",
    ciudad: "Detectando ubicación...",
    cargando: true,
  });

  const cargarClima = async (lat = -34.6037, lon = -58.3816, nombreCiudad = "Buenos Aires") => {
    try {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`
      );
      if (!res.ok) throw new Error("No se pudo obtener el clima");

      const data = await res.json();
      const temp = Math.round(data.current?.temperature_2m ?? 24);
      const code = data.current?.weather_code ?? 0;

      let descripcion = "Soleado / Despejado";
      if (code > 0 && code <= 3) descripcion = "Parcialmente nublado";
      else if (code >= 45 && code <= 48) descripcion = "Neblina";
      else if (code >= 51 && code <= 67) descripcion = "Llovizna";
      else if (code >= 71) descripcion = "Lluvia";

      setClima({
        temperatura: temp,
        descripcion,
        ciudad: nombreCiudad,
        cargando: false,
      });
    } catch {
      setClima({
        temperatura: 26,
        descripcion: "Soleado ideal para helados",
        ciudad: "Ubicación local",
        cargando: false,
      });
    }
  };

  const refrescar = () => {
    setClima((prev) => ({ ...prev, cargando: true, error: undefined }));
    void cargarClima();
  };

  useEffect(() => {
    let inicial: ReturnType<typeof setTimeout> | undefined;

    if (typeof window !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void cargarClima(pos.coords.latitude, pos.coords.longitude, "Tu zona");
        },
        () => {
          // Si el usuario rechaza la geolocalización, usamos valores por defecto
          void cargarClima();
        },
        { timeout: 5000 }
      );
    } else {
      inicial = setTimeout(() => {
        void cargarClima();
      }, 0);
    }

    return () => {
      if (inicial) clearTimeout(inicial);
    };
  }, []);

  return (
    <div className="flex items-center gap-2.5 bg-white/80 dark:bg-zinc-800/80 backdrop-blur-md px-3 py-2 rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm text-sm">
      <div className="p-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
        <CloudSun className="w-5 h-5 animate-pulse" />
      </div>

      <div className="min-w-0">
        <div className="flex items-center gap-1.5 font-bold text-zinc-900 dark:text-zinc-100">
          <Thermometer className="w-4 h-4 text-rose-500 shrink-0" />
          <span>{clima.cargando ? "--" : `${clima.temperatura}°C`}</span>
          <span className="hidden lg:inline text-xs font-normal text-zinc-500 dark:text-zinc-400 truncate">
            • {clima.descripcion}
          </span>
        </div>
        <div className="flex items-center gap-1 text-[11px] text-zinc-400">
          <MapPin className="w-3 h-3 shrink-0" />
          <span className="truncate max-w-[110px]">{clima.ciudad}</span>
          <button
            onClick={refrescar}
            title="Actualizar clima"
            className="hover:text-zinc-600 dark:hover:text-zinc-200 ml-1 transition"
          >
            <RefreshCw className={`w-3 h-3 ${clima.cargando ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>
    </div>
  );
}
