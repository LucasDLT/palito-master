"use client";

import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { ExternalLink, Mail, Send } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Boton, Modal, Toasts, type ToastItem, type ToastTipo } from "@/components/ui";

const CORREO_DEV =
  process.env.NEXT_PUBLIC_CONTACTO_DEV_EMAIL || "m.pauladlt@gmail.com";

export function ContactoDev({ flotante = false }: { flotante?: boolean }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [asunto, setAsunto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const emailEfectivo = email || user?.email || "";

  const mailto = useMemo(() => {
    const asuntoFinal = asunto || "Consulta desde PalitoMaster";
    const cuerpo = [
      `Nombre: ${nombre || "Sin nombre"}`,
      `Email: ${emailEfectivo || "Sin email"}`,
      "",
      mensaje || "Escribí tu consulta aquí.",
    ].join("\n");
    return `mailto:${CORREO_DEV}?subject=${encodeURIComponent(
      asuntoFinal
    )}&body=${encodeURIComponent(cuerpo)}`;
  }, [asunto, mensaje, nombre, emailEfectivo]);

  function pushToast(mensajeToast: string, tipo: ToastTipo = "success") {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, mensaje: mensajeToast, tipo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }

  async function enviar() {
    if (!nombre.trim() || !emailEfectivo.trim() || !mensaje.trim()) {
      pushToast("Completá nombre, email y mensaje.", "warning");
      return;
    }
    setEnviando(true);
    try {
      const token = user ? await user.getIdToken() : null;
      const resp = await fetch("/api/contacto", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          nombre: nombre.trim(),
          email: emailEfectivo.trim(),
          asunto: asunto.trim(),
          mensaje: mensaje.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error ?? "No se pudo enviar.");
      pushToast("Mensaje enviado al desarrollador.");
      setAsunto("");
      setMensaje("");
      setAbierto(false);
    } catch (error: any) {
      pushToast(error?.message ?? "No se pudo enviar el mensaje.", "error");
    } finally {
      setEnviando(false);
    }
  }

  const ocultarFlotante = flotante && pathname === "/";

  return (
    <>
      {!ocultarFlotante &&
        (flotante ? (
          <button
            onClick={() => setAbierto(true)}
            className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-brand px-4 py-3 text-xs font-bold text-brand-contrast shadow-lg shadow-brand/25 hover:bg-brand-hover transition"
            title="Contactar al desarrollador"
          >
            <Mail className="w-4 h-4" /> Contacto
          </button>
        ) : (
          <button
            onClick={() => setAbierto(true)}
            className="flex items-center gap-1.5 rounded-2xl border border-app-border bg-app-surface px-2.5 sm:px-3 py-2.5 text-xs font-bold text-app-text hover:bg-app-surface-2 transition"
            title="Contactar al desarrollador"
          >
            <Mail className="w-4 h-4" />
            <span className="hidden lg:inline">Contacto</span>
          </button>
        ))}

      <Modal
        open={abierto}
        onClose={() => setAbierto(false)}
        title="Contactar al desarrollador"
        subtitle="Tu mensaje llega al correo del desarrollador. Si querés, podés abrir tu cliente de email."
        icon={
          <div className="w-10 h-10 rounded-2xl bg-brand-soft flex items-center justify-center">
            <Mail className="w-5 h-5 text-brand-ink" />
          </div>
        }
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <a
              href={mailto}
              className="inline-flex items-center gap-2 rounded-lg border border-app-border px-3 py-2 text-xs font-bold text-app-text hover:bg-app-surface-2"
            >
              Abrir email <ExternalLink className="w-4 h-4" />
            </a>
            <Boton variante="secondary" onClick={() => setAbierto(false)}>
              Cancelar
            </Boton>
            <Boton onClick={() => void enviar()} cargando={enviando}>
              <Send className="w-4 h-4" /> Enviar
            </Boton>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-app-muted uppercase tracking-wider mb-1">
                Tu nombre
              </label>
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Nombre"
                className="w-full rounded-lg border border-app-border bg-app-surface-2 px-3 py-2 text-app-text focus:ring-2 focus:ring-brand outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-app-muted uppercase tracking-wider mb-1">
                Tu email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={user?.email ?? "tu@email.com"}
                className="w-full rounded-lg border border-app-border bg-app-surface-2 px-3 py-2 text-app-text focus:ring-2 focus:ring-brand outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-app-muted uppercase tracking-wider mb-1">
              Asunto (opcional)
            </label>
            <input
              value={asunto}
              onChange={(e) => setAsunto(e.target.value)}
              placeholder="¿En qué podemos ayudarte?"
              className="w-full rounded-lg border border-app-border bg-app-surface-2 px-3 py-2 text-app-text focus:ring-2 focus:ring-brand outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-app-muted uppercase tracking-wider mb-1">
              Mensaje
            </label>
            <textarea
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              rows={5}
              placeholder="Contanos qué pasó o qué necesitás…"
              className="w-full rounded-lg border border-app-border bg-app-surface-2 px-3 py-2 text-app-text focus:ring-2 focus:ring-brand outline-none resize-y"
            />
          </div>
          <p className="text-[11px] text-app-muted">
            El destinatario es <b>{CORREO_DEV}</b>. El botón “Abrir email” usa tu
            cliente de correo como alternativa.
          </p>
        </div>
      </Modal>

      <Toasts toasts={toasts} />
    </>
  );
}
