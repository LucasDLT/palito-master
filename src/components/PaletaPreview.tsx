"use client";

import React from "react";
import { PaletaPreviewProps } from "./PaletaPreviewProps";

export function PaletaPreview({ colores, icono, tamaño = "md" }: PaletaPreviewProps) {
  const isLg = tamaño === "lg";
  const ancho = isLg ? "w-20" : "w-14";
  const alto = isLg ? "h-32" : "h-20";
  const paloAlto = isLg ? "h-12 w-4" : "h-7 w-2.5";

  // Generar estilo de fondo según cantidad de colores
  let backgroundStyle: React.CSSProperties = {};

  if (!colores || colores.length === 0) {
    backgroundStyle = { backgroundColor: "#38bdf8" };
  } else if (colores.length === 1) {
    backgroundStyle = { backgroundColor: colores[0] };
  } else {
    // Rayas horizontales o degradado definido
    const porcentajePorFranja = 100 / colores.length;
    const gradientStops = colores
      .map((c, i) => `${c} ${i * porcentajePorFranja}%, ${c} ${(i + 1) * porcentajePorFranja}%`)
      .join(", ");
    backgroundStyle = {
      backgroundImage: `linear-gradient(to bottom, ${gradientStops})`,
    };
  }

  return (
    <div className="flex flex-col items-center justify-center select-none py-1">
      {/* Cuerpo del palito de helado */}
      <div
        className={`${ancho} ${alto} rounded-t-full rounded-b-xl shadow-md relative overflow-hidden flex items-center justify-center border border-black/10 transition-transform duration-200 hover:scale-105`}
        style={backgroundStyle}
      >
        {/* Brillo 3D del helado */}
        <div className="absolute top-2 left-2 w-2 h-1/2 bg-white/35 rounded-full blur-[1px]" />

        {/* Icono / emoji de sabor */}
        <span className={`${isLg ? "text-3xl" : "text-xl"} drop-shadow-md z-10`}>
          {icono || "🍦"}
        </span>
      </div>

      {/* Palito de madera */}
      <div
        className={`${paloAlto} bg-[#d4a373] rounded-b-md shadow-inner border border-[#b07d50] -mt-0.5`}
      />
    </div>
  );
}
