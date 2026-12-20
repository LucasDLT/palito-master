"use client";

import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { ExternalLink, Mail } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Boton, Modal, Toasts, type ToastItem, type ToastTipo } from "@/components/ui";

const CORREO_DEV = "lucas.sebas.dev@gmail.com";

export function ContactoDev({ flotante = false }: { flotante?: boolean }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [asunto, setAsunto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [registrando, setRegistrando] = useState(false);
  const [mailtoListo, setMailtoListo] = useState<string | null>(null);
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
      `[PalitoMaster] ${asuntoFinal}`
    )}&body=${encodeURIComponent(cuerpo)}`;
  }, [asunto, mensaje, nombre, emailEfectivo]);

  function pushToast(mensajeToast: string, tipo: ToastTipo = "success") {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, mensaje: mensajeToast, tipo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }

  function abrirModal() {
    setMailtoListo(null);
    setAbierto(true);
  }

  function abrirEmail() {
    if (!nombre.trim() || !emailEfectivo.trim() || !mensaje.trim()) {
      pushToast("Completá nombre, email y mensaje.", "warning");
      return;
    }

    // Abrir el mailto dentro del gesto del click: los bloqueadores lo permiten.
    setMailtoListo(mailto);
    window.location.href = mailto;
    setRegistrando(true);

    void (async () => {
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
        const texto = await resp.text();
        let data: { error?: string } | null = null;
        try {
          data = texto ? JSON.parse(texto) : null;
        } catch {
          console.error(
            "El servidor devolvió una respuesta inesperada:",
            resp.status,
            texto.slice(0, 400)
          );
        }
        if (!resp.ok) {
          throw new Error(data?.error ?? "No se pudo guardar el mensaje.");
        }
        pushToast("Listo: revisá tu correo y enviá el mensaje.");
        setAsunto("");
        setMensaje("");
      } catch (error: any) {
        // El detalle técnico queda en consola; al usuario se le da una salida clara.
        console.error("No se pudo registrar el mensaje de contacto:", error);
        pushToast(
          "No pudimos guardar el mensaje, pero tu correo quedó abierto. Enviá el correo desde ahí.",
          "warning"
        );
      } finally {
        setRegistrando(false);
      }
    })();
  }

  const ocultarFlotante = flotante && pathname === "/";

  return (
    <>
      {!ocultarFlotante &&
        (flotante ? (
          <button
            onClick={abrirModal}
            className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-brand px-4 py-3 text-xs font-bold text-brand-contrast shadow-lg shadow-brand/25 hover:bg-brand-hover transition"
            title="Contactar al desarrollador"
          >
            <Mail className="w-4 h-4" /> Contacto
          </button>
        ) : (
          <button
            onClick={abrirModal}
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
        subtitle="Se abre tu correo con el mensaje listo. Solo tenés que enviarlo."
        icon={
          <div className="w-10 h-10 rounded-2xl bg-brand-soft flex items-center justify-center">
            <Mail className="w-5 h-5 text-brand-ink" />
          </div>
        }
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Boton variante="secondary" onClick={() => setAbierto(false)}>
              Cancelar
            </Boton>
            <Boton onClick={abrirEmail} cargando={registrando}>
              <Mail className="w-4 h-4" /> Abrir email al desarrollador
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
          <p className="text-sm text-app-muted">
            Al tocar el botón se abre tu correo con todo preparado. Revisalo y
            tocá <b>Enviar</b> para que el desarrollador reciba tu mensaje.
          </p>
          {mailtoListo && (
            <a
              href={mailtoListo}
              className="inline-flex items-center gap-2 rounded-lg border border-brand/40 bg-brand-soft px-3 py-2 text-xs font-bold text-brand-ink hover:bg-brand/15"
            >
              Si no se abrió tu correo, hacé clic acá{" "}
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </Modal>

      <Toasts toasts={toasts} />
    </>
  );
}
