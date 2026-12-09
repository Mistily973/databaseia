import { getIdToken } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import type { DatabaseTable } from "@/lib/dashboard/types";

type Fila = Record<string, string>;

async function llamar<T>(url: string, opciones: RequestInit = {}): Promise<T> {
  const usuario = getFirebaseAuth().currentUser;
  if (!usuario) throw new Error("Inicia sesión nuevamente.");

  const token = await getIdToken(usuario);
  const response = await fetch(url, {
    ...opciones,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(
      typeof error?.mensaje === "string"
        ? error.mensaje
        : "No se pudo completar la operación.",
    );
  }
  return response.json() as Promise<T>;
}

const base = (id: string) => `/api/data/${encodeURIComponent(id)}`;

export const listarTablas = () => llamar<DatabaseTable[]>("/api/data");

export const obtenerTabla = (id: string) => llamar<DatabaseTable>(base(id));

export const crearTabla = (
  tabla: Pick<DatabaseTable, "name" | "fileName" | "columns" | "rows">,
) =>
  llamar<DatabaseTable>("/api/data", {
    method: "POST",
    body: JSON.stringify(tabla),
  });

export const eliminarTabla = (id: string) =>
  llamar<{ ok: true }>(base(id), { method: "DELETE" });

export const agregarFila = (id: string, row: Fila) =>
  llamar<{ id: string }>(`${base(id)}/filas`, {
    method: "POST",
    body: JSON.stringify({ row }),
  });

export const editarFila = (id: string, filaId: string, row: Fila) =>
  llamar<{ ok: true }>(`${base(id)}/filas/${encodeURIComponent(filaId)}`, {
    method: "PUT",
    body: JSON.stringify({ row }),
  });

export const eliminarFila = (id: string, filaId: string) =>
  llamar<{ ok: true }>(`${base(id)}/filas/${encodeURIComponent(filaId)}`, {
    method: "DELETE",
  });
