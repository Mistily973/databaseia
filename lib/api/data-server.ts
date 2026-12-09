import { adminDb } from "@/lib/firebase-admin";
import type { Column } from "@/lib/dashboard/types";
import { autorizar, errorApi } from "@/lib/api/api";

export const MAX_FILAS = 5000;
export const MAX_COLUMNAS = 100;
export const MAX_VALOR = 2000;

// 0 -> "000000", 1 -> "000001"... (el id del documento de cada fila)
export const idFila = (orden: number) => String(orden).padStart(6, "0");

// Devuelve la base solo si existe Y pertenece al usuario
// Devuelve la base si existe y es del usuario (o si el usuario es admin)
export async function obtenerBase(id: string, uid: string, admin = false) {
  const ref = adminDb.collection("bases").doc(id);
  const doc = await ref.get();
  if (!doc.exists || (!admin && doc.data()?.uid !== uid)) return null;
  return { ref, datos: doc.data()! };
}

// ---- Permisos: cambia "admin" por "usuario" (o al revés) para ajustar la regla ----
export const PERMISOS = {
  crearBase: "usuario",
  agregarFila: "usuario",
  editarFila: "usuario",
  eliminarFila: "admin",
  eliminarBase: "admin",
} as const;

export async function autorizarAccion(
  request: Request,
  accion: keyof typeof PERMISOS,
) {
  const auth = await autorizar(request);
  if (auth instanceof Response) return auth;
  if (PERMISOS[accion] === "admin" && !auth.admin) {
    return errorApi("Solo un administrador puede hacer esto.", 403);
  }
  return auth;
}

// Valida el cuerpo { row: { columna: valor } } y lo convierte a un arreglo
// de valores en el orden de las columnas
export function leerFila(datos: unknown, columns: Column[]): string[] | null {
  if (typeof datos !== "object" || datos === null) return null;
  const row = (datos as Record<string, unknown>).row;
  if (typeof row !== "object" || row === null || Array.isArray(row))
    return null;

  const fila = row as Record<string, unknown>;
  const valores: string[] = [];
  for (const c of columns) {
    const v = fila[c.name] ?? "";
    if (typeof v !== "string" || v.length > MAX_VALOR) return null;
    valores.push(v.trim());
  }
  return valores.some((v) => v !== "") ? valores : null; // no se aceptan filas vacías
}
