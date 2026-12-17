"use client";

import type { EstadoApp } from "@/lib/app-store";
import type { ColoresApp } from "@/lib/personalizacion";
import type {
  Evento,
  Helado,
  Partida,
  Periodo,
  TipoEvento,
  Venta,
} from "@/types";
import { fechaCorta, fechaHora, moneda, numero } from "./format";

type RGB = [number, number, number];

export type OpcionesInforme = {
  estado: EstadoApp;
  /** null = estado actual en vivo. */
  periodo: Periodo | null;
  colores: ColoresApp;
  owner?: { email?: string | null; nombre?: string | null } | null;
};

const MARGEN = 14;
const ALTO_BANDA = 30;

const ETIQUETAS_EVENTO: Record<TipoEvento, string> = {
  partida_agregada: "Partida agregada",
  partida_activada: "Partida activada",
  partida_agotada: "Partida agotada",
  partida_reiniciada: "Partida reiniciada",
  periodo_cerrado: "Período cerrado",
  helado_editado: "Helado editado",
  venta_modificada: "Venta modificada",
  venta_anulada: "Venta anulada",
};

function aRgb(hex: string): RGB {
  const value = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim())?.[1] ?? "f43f5e";
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function mezclar(color: RGB, destino: RGB, factor: number): RGB {
  return color.map((canal, i) =>
    Math.round(canal * (1 - factor) + destino[i] * factor)
  ) as RGB;
}

function contraste(hex: string): RGB {
  const [r, g, b] = aRgb(hex);
  const canales = [r, g, b].map((valor) => {
    const c = valor / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  const luminancia =
    0.2126 * canales[0] + 0.7152 * canales[1] + 0.0722 * canales[2];
  return luminancia > 0.42 ? [24, 24, 27] : [255, 255, 255];
}

function textoVenta(venta: Venta): string {
  if (venta.anulada) return "Anulada";
  if (venta.modificada) return "Modificada";
  return "OK";
}

function estadoPartida(estado: Partida["estado"]): string {
  if (estado === "en_venta") return "En venta";
  if (estado === "en_espera") return "En espera";
  return "Agotada";
}

function alcancePeriodo(periodo: Periodo): string {
  if (periodo.alcance === "global") return "Global";
  return periodo.alcance.replace("helado:", "Sabor: ");
}

function filasHelados(helados: Helado[]): string[][] {
  if (helados.length === 0) return [["Sin helados registrados", "", "", "", "", "", ""]];
  return helados.map((h) => [
    h.nombre,
    h.tipoBase === "agua" ? "Agua" : "Crema",
    numero(h.stockActual),
    numero(h.umbralAlerta),
    moneda(h.precioCosto),
    moneda(h.precioVenta),
    numero(h.ventasTotales),
  ]);
}

function filasPartidas(partidas: Partida[]): string[][] {
  if (partidas.length === 0) return [["Sin partidas registradas", "", "", "", "", "", ""]];
  return partidas.map((p) => [
    p.heladoNombre,
    fechaCorta(p.fechaIngreso),
    estadoPartida(p.estado),
    numero(p.cantidadInicial),
    numero(p.cantidadVendida),
    numero(p.cantidadRemanente),
    moneda(p.costoTotal),
  ]);
}

function filasVentas(ventas: Venta[]): string[][] {
  if (ventas.length === 0) return [["Sin ventas registradas", "", "", "", "", "", "", ""]];
  return ventas.map((v) => [
    fechaHora(v.fecha),
    v.heladoNombre,
    numero(v.cantidad),
    moneda(v.precioUnitario),
    moneda(v.total),
    moneda(v.costoTotal),
    moneda(v.ganancia),
    textoVenta(v),
  ]);
}

function filasPeriodos(periodos: Periodo[]): string[][] {
  if (periodos.length === 0) return [["Sin períodos cerrados", "", "", "", "", "", ""]];
  return periodos.map((p) => [
    p.nombre,
    fechaCorta(p.fechaInicio),
    fechaCorta(p.fechaCierre),
    alcancePeriodo(p),
    numero(p.unidades),
    moneda(p.facturacion),
    moneda(p.ganancia),
  ]);
}

function filasEventos(eventos: Evento[]): string[][] {
  if (eventos.length === 0) return [["Sin eventos registrados", "", ""]];
  return eventos.map((e) => [
    fechaHora(e.fecha),
    ETIQUETAS_EVENTO[e.tipo] ?? e.tipo,
    e.mensaje,
  ]);
}

function eventosDelPeriodo(eventos: Evento[], periodo: Periodo): Evento[] {
  const inicio = new Date(periodo.fechaInicio).getTime();
  const fin = new Date(periodo.fechaCierre).getTime();
  return eventos.filter((e) => {
    const fecha = new Date(e.fecha).getTime();
    return fecha >= inicio && fecha <= fin;
  });
}

/** Genera y descarga el informe PDF en el navegador. */
export async function descargarInformePdf({
  estado,
  periodo,
  colores,
  owner,
}: OpcionesInforme): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const area = ancho - MARGEN * 2;

  const primario = aRgb(colores.primario);
  const secundario = aRgb(colores.secundario);
  const textoBanda = contraste(colores.primario);
  const suave = mezclar(primario, [255, 255, 255], 0.93);
  const texto = [39, 39, 42] as RGB;
  const muted = [113, 113, 122] as RGB;
  const borde = [228, 228, 231] as RGB;
  const generadoEl = new Date();
  const etiquetaGenerado = fechaHora(generadoEl.toISOString());

  /* ------------------------------- Cabecera ------------------------------ */
  doc.setFillColor(...primario);
  doc.rect(0, 0, ancho, ALTO_BANDA, "F");
  doc.setFillColor(...secundario);
  doc.rect(0, ALTO_BANDA, ancho, 2.2, "F");

  // Cono de helado dibujado con formas vectoriales.
  const cx = MARGEN + 1;
  const cy = 8;
  doc.setFillColor(...secundario);
  doc.circle(cx + 4.5, cy + 4, 4.1, "F");
  doc.setFillColor(...primario);
  doc.circle(cx + 9, cy + 4.3, 4.1, "F");
  doc.setFillColor(...secundario);
  doc.circle(cx + 13.5, cy + 4, 4.1, "F");
  doc.setFillColor(251, 191, 36);
  doc.triangle(cx + 5.2, cy + 7, cx + 12.8, cy + 7, cx + 9, cy + 16, "F");
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.25);
  doc.line(cx + 6.4, cy + 9.5, cx + 11.6, cy + 9.5);
  doc.line(cx + 7.3, cy + 12, cx + 10.7, cy + 12);
  doc.setFillColor(225, 29, 72);
  doc.circle(cx + 9, cy - 0.2, 1.3, "F");

  doc.setTextColor(...textoBanda);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("PalitoMaster", MARGEN + 23, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Informe de operación", MARGEN + 23, 20);

  doc.setFontSize(8);
  const datosDerecha = [
    `Generado: ${etiquetaGenerado}`,
    owner?.email ? `Cuenta: ${owner.email}` : "Cuenta: invitado",
    periodo ? `Período: ${periodo.nombre}` : "Período: estado actual",
  ];
  datosDerecha.forEach((linea, i) => {
    doc.text(linea, ancho - MARGEN, 9 + i * 5.2, { align: "right" });
  });

  /* ------------------------------- Resumen ------------------------------- */
  const ventasActivas = estado.ventas.filter((v) => !v.anulada);
  const facturacion = ventasActivas.reduce((sum, v) => sum + v.total, 0);
  const ganancia = ventasActivas.reduce((sum, v) => sum + v.ganancia, 0);
  const stockTotal = estado.helados.reduce((sum, h) => sum + h.stockActual, 0);
  const partidasActivas = estado.partidas.filter((p) => p.estado === "en_venta").length;

  const kpis = periodo
    ? [
        ["Unidades", "Facturación", "Costo", "Ganancia", "Alcance"],
        [
          numero(periodo.unidades),
          moneda(periodo.facturacion),
          moneda(periodo.costo),
          moneda(periodo.ganancia),
          alcancePeriodo(periodo),
        ],
      ]
    : [
        ["Helados", "Stock total", "Partidas activas", "Ventas", "Facturación", "Ganancia"],
        [
          numero(estado.helados.length),
          numero(stockTotal),
          numero(partidasActivas),
          numero(ventasActivas.length),
          moneda(facturacion),
          moneda(ganancia),
        ],
      ];

  const opcionesBase = {
    theme: "grid" as const,
    startY: ALTO_BANDA + 12,
    margin: { left: MARGEN, right: MARGEN, bottom: 18 },
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 2,
      textColor: texto,
      lineColor: borde,
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: primario,
      textColor: contraste(colores.primario),
      fontStyle: "bold" as const,
    },
    alternateRowStyles: { fillColor: suave },
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...texto);
  doc.text(periodo ? `Resumen · ${periodo.nombre}` : "Resumen · estado actual", MARGEN, ALTO_BANDA + 9);

  autoTable(doc, {
    ...opcionesBase,
    head: [kpis[0]],
    body: [kpis[1]],
    tableWidth: area,
  });

  let y = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? ALTO_BANDA + 20;

  const agregarSeccion = (titulo: string, head: string[], body: string[][]) => {
    y += 9;
    if (y > alto - 30) {
      doc.addPage();
      y = MARGEN + 4;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...texto);
    doc.text(titulo, MARGEN, y);

    autoTable(doc, {
      ...opcionesBase,
      startY: y + 3,
      head: [head],
      body,
      tableWidth: area,
      columnStyles: body[0]?.length === 3 ? { 2: { cellWidth: area * 0.58 } } : {},
    });

    y = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 10;
  };

  if (periodo) {
    agregarSeccion(
      "Detalle por helado",
      ["Sabor", "Unidades", "Facturación", "Ganancia"],
      periodo.detalle.length
        ? periodo.detalle.map((d) => [
            d.heladoNombre,
            numero(d.unidades),
            moneda(d.facturacion),
            moneda(d.ganancia),
          ])
        : [["Sin detalle archivado", "", "", ""]]
    );

    const ventasPeriodo = estado.ventas.filter((v) => v.periodoId === periodo.id);
    agregarSeccion(
      "Ventas del período",
      ["Fecha", "Sabor", "Cant.", "Unitario", "Total", "Costo", "Ganancia", "Estado"],
      filasVentas(ventasPeriodo)
    );

    agregarSeccion(
      "Eventos del período",
      ["Fecha", "Tipo", "Mensaje"],
      filasEventos(eventosDelPeriodo(estado.eventos, periodo))
    );
  } else {
    agregarSeccion(
      "Helados",
      ["Sabor", "Base", "Stock", "Umbral", "Costo", "Precio", "Ventas"],
      filasHelados(estado.helados)
    );

    agregarSeccion(
      "Partidas",
      ["Sabor", "Ingreso", "Estado", "Inicial", "Vendida", "Remanente", "Costo total"],
      filasPartidas(estado.partidas)
    );

    agregarSeccion(
      "Ventas",
      ["Fecha", "Sabor", "Cant.", "Unitario", "Total", "Costo", "Ganancia", "Estado"],
      filasVentas(estado.ventas)
    );

    agregarSeccion(
      "Períodos cerrados",
      ["Nombre", "Desde", "Hasta", "Alcance", "Unidades", "Facturación", "Ganancia"],
      filasPeriodos(estado.periodos)
    );

    agregarSeccion(
      "Eventos",
      ["Fecha", "Tipo", "Mensaje"],
      filasEventos(estado.eventos)
    );
  }

  /* ------------------------------- Pie ----------------------------------- */
  const totalPaginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= totalPaginas; pagina += 1) {
    doc.setPage(pagina);
    doc.setDrawColor(...borde);
    doc.setLineWidth(0.2);
    doc.line(MARGEN, alto - 12, ancho - MARGEN, alto - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text(
      `PalitoMaster · Generado el ${etiquetaGenerado}`,
      MARGEN,
      alto - 8
    );
    doc.text(
      `Página ${pagina} de ${totalPaginas}`,
      ancho - MARGEN,
      alto - 8,
      { align: "right" }
    );
  }

  const fecha = generadoEl.toISOString().slice(0, 10);
  const sufijo = periodo
    ? periodo.nombre
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    : "estado-actual";

  doc.save(`palitomaster-informe-${sufijo || "periodo"}-${fecha}.pdf`);
}
