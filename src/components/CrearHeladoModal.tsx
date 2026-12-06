"use client";

import React, { useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import type { CrearHeladoInput } from "@/lib/app-store";
import { moneda } from "@/lib/format";
import { PaletaPreview } from "./PaletaPreview";
import { Boton, Modal } from "./ui";

interface CrearHeladoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGuardar: (input: CrearHeladoInput) => Promise<void>;
  modo: "guest" | "cloud";
}

const PALETA_COLORES = [
  { nombre: "Frutilla", hex: "#f43f5e" },
  { nombre: "Manzana", hex: "#22c55e" },
  { nombre: "Limón", hex: "#facc15" },
  { nombre: "Naranja", hex: "#fb923c" },
  { nombre: "Uva", hex: "#a855f7" },
  { nombre: "Cielo", hex: "#06b6d4" },
  { nombre: "Chocolate", hex: "#78350f" },
  { nombre: "Crema", hex: "#fef08a" },
  { nombre: "Dulce de leche", hex: "#b45309" },
  { nombre: "Menta", hex: "#5eead4" },
];

const EMOJIS_SABORES = [
  "🍏", "🍓", "🍋", "🍊", "🍇", "🍫", "🍒", "🥥", "🍍", "🍉", "🍭", "🍦",
];

export function CrearHeladoModal({
  isOpen,
  onClose,
  onGuardar,
  modo,
}: CrearHeladoModalProps) {
  const [nombre, setNombre] = useState("");
  const [tipoBase, setTipoBase] = useState<"agua" | "crema">("agua");
  const [colores, setColores] = useState<string[]>(["#22c55e"]);
  const [icono, setIcono] = useState("🍏");
  const [precioCosto, setPrecioCosto] = useState(350);
  const [precioVenta, setPrecioVenta] = useState(900);
  const [cantidadInicial, setCantidadInicial] = useState(50);
  const [umbralAlerta, setUmbralAlerta] = useState(10);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const gananciaUnitaria = precioVenta - precioCosto;
  const margenPorcentaje =
    precioCosto > 0 ? Math.round((gananciaUnitaria / precioCosto) * 100) : 0;
  const gananciaLote = gananciaUnitaria * cantidadInicial;

  function toggleColor(hex: string) {
    if (colores.includes(hex)) {
      if (colores.length > 1) setColores(colores.filter((c) => c !== hex));
    } else if (colores.length < 3) {
      setColores([...colores, hex]);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("Poné un nombre al helado.");
      return;
    }
    if (precioVenta < precioCosto) {
      setError("El precio de venta no puede ser menor al costo.");
      return;
    }
    if (cantidadInicial < 1) {
      setError("La partida inicial debe tener al menos 1 unidad.");
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      await onGuardar({
        nombre: nombre.trim(),
        tipoBase,
        colores,
        icono,
        precioCosto: Number(precioCosto),
        precioVenta: Number(precioVenta),
        cantidadInicial: Number(cantidadInicial),
        umbralAlerta: Number(umbralAlerta),
      });
      setNombre("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el helado.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Nuevo helado de palito"
      subtitle="Definí el sabor, los precios y la primera partida."
      icon={
        <span className="p-2.5 rounded-2xl bg-rose-100 dark:bg-rose-950/40 text-rose-500">
          <Sparkles className="w-5 h-5" />
        </span>
      }
      size="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-center bg-zinc-50 dark:bg-zinc-800/50 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-700">
          <div className="flex flex-col items-center justify-center">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2">
              Vista previa
            </span>
            <PaletaPreview colores={colores} icono={icono} tamaño="lg" />
          </div>

          <div className="sm:col-span-2 space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                Nombre del helado
              </label>
              <input
                type="text"
                required
                placeholder="Ej.: Agua manzana verde"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                Base
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTipoBase("agua")}
                  className={`py-2 px-3 text-xs font-bold rounded-xl border transition ${
                    tipoBase === "agua"
                      ? "bg-cyan-500 text-white border-cyan-500 shadow-md shadow-cyan-500/20"
                      : "bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700"
                  }`}
                >
                  💧 A base de agua
                </button>
                <button
                  type="button"
                  onClick={() => setTipoBase("crema")}
                  className={`py-2 px-3 text-xs font-bold rounded-xl border transition ${
                    tipoBase === "crema"
                      ? "bg-amber-500 text-white border-amber-500 shadow-md shadow-amber-500/20"
                      : "bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700"
                  }`}
                >
                  🥛 A base de crema
                </button>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
              Colores (hasta 3 para hacer capas)
            </label>
            <span className="text-[11px] text-zinc-400">{colores.length}/3</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PALETA_COLORES.map((c) => {
              const seleccionado = colores.includes(c.hex);
              return (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => toggleColor(c.hex)}
                  className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-[11px] font-medium border transition-all ${
                    seleccionado
                      ? "ring-2 ring-rose-500 border-rose-500 shadow-sm"
                      : "border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span className="text-zinc-700 dark:text-zinc-300">{c.nombre}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">
            Emoji del sabor
          </label>
          <div className="flex flex-wrap gap-1.5">
            {EMOJIS_SABORES.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => setIcono(emoji)}
                className={`text-lg p-1.5 rounded-xl border transition ${
                  icono === emoji
                    ? "bg-rose-50 dark:bg-rose-950/40 border-rose-500 scale-105 shadow-sm"
                    : "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-700"
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
              Costo proveedor / u.
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-sm">
                $
              </span>
              <input
                type="number"
                min={0}
                step={1}
                required
                value={precioCosto}
                onChange={(e) => setPrecioCosto(Number(e.target.value))}
                className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
              Precio de venta
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-sm">
                $
              </span>
              <input
                type="number"
                min={0}
                step={1}
                required
                value={precioVenta}
                onChange={(e) => setPrecioVenta(Number(e.target.value))}
                className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
              Unidades de la 1.ª partida
            </label>
            <input
              type="number"
              min={1}
              required
              value={cantidadInicial}
              onChange={(e) => setCantidadInicial(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
              Avisar con menos de
            </label>
            <input
              type="number"
              min={1}
              required
              value={umbralAlerta}
              onChange={(e) => setUmbralAlerta(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
              Ganancia por unidad
            </span>
            <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">
              {moneda(gananciaUnitaria)}{" "}
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-500">
                ({margenPorcentaje}% margen)
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 block">
              Ganancia estimada de la partida
            </span>
            <span className="font-extrabold text-emerald-800 dark:text-emerald-200">
              {moneda(gananciaLote)}
            </span>
          </div>
        </div>

        {modo === "guest" && (
          <p className="text-[11px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-xl px-3 py-2">
            Estás como invitado: este helado se guarda en memoria. Iniciá sesión
            para conservarlo.
          </p>
        )}

        {error && (
          <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Boton type="button" variante="secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardando}>
            <Plus className="w-4 h-4" />
            Crear helado
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
