import { FieldValue, type Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { autorizar, errorApi } from "@/lib/api/api";
import {
  MAX_COLUMNAS,
  MAX_FILAS,
  MAX_VALOR,
  idFila,
} from "@/lib/api/data-server";
import type { Column, ColumnType, DatabaseTable } from "@/lib/dashboard/types";

export const runtime = "nodejs";

const TIPOS: ColumnType[] = ["TEXT", "NUMBER", "DATE", "BOOLEAN"];

interface TablaNueva {
  name: string;
  fileName: string;
  columns: Column[];
  filas: string[][]; // valores en el orden de las columnas
}

type Validacion = { datos: TablaNueva } | { error: string };

const esTexto = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;

async function leerCuerpo(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function validar(entrada: unknown): Validacion {
  if (typeof entrada !== "object" || entrada === null) {
    return { error: "No se recibieron datos." };
  }
  const d = entrada as Record<string, unknown>;

  if (!esTexto(d.name, 100) || !esTexto(d.fileName, 200)) {
    return { error: "Escribe un nombre válido para la base de datos." };
  }
  if (!Array.isArray(d.columns) || d.columns.length === 0) {
    return { error: "El archivo no tiene columnas." };
  }
  if (d.columns.length > MAX_COLUMNAS) {
    return {
      error: `El archivo supera el límite de ${MAX_COLUMNAS} columnas.`,
    };
  }
  if (!Array.isArray(d.rows) || d.rows.length === 0) {
    return { error: "El archivo no tiene registros." };
  }
  if (d.rows.length > MAX_FILAS) {
    return { error: `El archivo supera el límite de ${MAX_FILAS} filas.` };
  }

  const columns: Column[] = [];
  const vistos = new Set<string>();
  for (const c of d.columns) {
    if (typeof c !== "object" || c === null) {
      return { error: "Una de las columnas tiene un formato inválido." };
    }
    const x = c as Record<string, unknown>;
    if (!esTexto(x.name, 200)) {
      return { error: "Una columna no tiene nombre válido." };
    }
    if (typeof x.type !== "string" || !TIPOS.includes(x.type as ColumnType)) {
      return {
        error: `La columna "${x.name}" tiene un tipo de dato no válido.`,
      };
    }
    if (
      typeof x.sample !== "string" ||
      x.sample.length > 500 ||
      typeof x.nullable !== "boolean"
    ) {
      return { error: `La columna "${x.name}" tiene datos inválidos.` };
    }
    if (vistos.has(x.name)) {
      return { error: `Hay dos columnas con el nombre "${x.name}".` };
    }
    vistos.add(x.name);
    columns.push({
      name: x.name,
      type: x.type as ColumnType,
      sample: x.sample,
      nullable: x.nullable,
    });
  }

  const filas: string[][] = [];
  for (let i = 0; i < d.rows.length; i++) {
    const r = d.rows[i];
    if (typeof r !== "object" || r === null || Array.isArray(r)) {
      return { error: `La fila ${i + 1} tiene un formato inválido.` };
    }
    const fila = r as Record<string, unknown>;
    const valores: string[] = [];
    for (const c of columns) {
      const v = fila[c.name] ?? "";
      if (typeof v !== "string") {
        return {
          error: `La fila ${i + 1} tiene un valor no válido en "${c.name}".`,
        };
      }
      if (v.length > MAX_VALOR) {
        return {
          error: `La fila ${i + 1} tiene un valor demasiado largo en "${c.name}".`,
        };
      }
      valores.push(v);
    }
    filas.push(valores);
  }

  return {
    datos: { name: d.name.trim(), fileName: d.fileName.trim(), columns, filas },
  };
}

export async function POST(request: Request) {
  const auth = await autorizar(request);
  if (auth instanceof Response) return auth;

  const cuerpo = await leerCuerpo(request);
  const resultado = validar(cuerpo);
  if ("error" in resultado) {
    console.error(
      "Subida rechazada:",
      resultado.error,
      "| cuerpo:",
      JSON.stringify(cuerpo)?.slice(0, 600),
    );
    return errorApi(resultado.error, 400);
  }
  const datos = resultado.datos;

  const ref = adminDb.collection("bases").doc();
  try {
    // No permitir dos bases con el mismo nombre para el mismo usuario
    const repetida = await adminDb
      .collection("bases")
      .where("uid", "==", auth.uid)
      .where("name", "==", datos.name)
      .limit(1)
      .get();
    if (!repetida.empty) {
      return errorApi("Ya tienes una base de datos con ese nombre.", 409);
    }

    const uploadedAt = new Date().toISOString().slice(0, 10);
    await ref.set({
      uid: auth.uid,
      name: datos.name,
      fileName: datos.fileName,
      uploadedAt,
      rowCount: datos.filas.length,
      siguienteOrden: datos.filas.length, // para agregar filas nuevas al final
      columns: datos.columns,
      creadoEn: FieldValue.serverTimestamp(),
    });

    // Lotes de 400 (Firestore permite máximo 500 escrituras por lote)
    for (let i = 0; i < datos.filas.length; i += 400) {
      const lote = adminDb.batch();
      datos.filas.slice(i, i + 400).forEach((valores, j) => {
        const orden = i + j;
        lote.set(ref.collection("filas").doc(idFila(orden)), {
          orden,
          valores,
        });
      });
      await lote.commit();
    }

    const respuesta: DatabaseTable = {
      id: ref.id,
      name: datos.name,
      fileName: datos.fileName,
      uploadedAt,
      rowCount: datos.filas.length,
      columns: datos.columns,
      rows: [], // el cliente ya tiene las filas
      rowIds: datos.filas.map((_, orden) => idFila(orden)),
    };
    return Response.json(respuesta, { status: 201 });
  } catch (error) {
    console.error("Error al crear la base: ", error);
    await adminDb.recursiveDelete(ref).catch(() => undefined); // no dejar datos a medias
    return errorApi("No se pudo crear la base de datos.", 500);
  }
}

// Lista las bases del usuario SIN filas (la más reciente primero)
export async function GET(request: Request) {
  const auth = await autorizar(request);
  if (auth instanceof Response) return auth;

  try {
    const snapshot = await adminDb
      .collection("bases")
      .where("uid", "==", auth.uid)
      .get();

    const tablas = snapshot.docs
      .map((doc) => {
        const d = doc.data();
        const tabla: DatabaseTable = {
          id: doc.id,
          name: d.name,
          fileName: d.fileName,
          uploadedAt: d.uploadedAt,
          rowCount: d.rowCount,
          columns: d.columns as Column[],
          rows: [],
          rowIds: [],
        };
        return {
          tabla,
          creadoEn: (d.creadoEn as Timestamp | undefined)?.toMillis() ?? 0,
        };
      })
      .sort((a, b) => b.creadoEn - a.creadoEn)
      .map((x) => x.tabla);

    return Response.json(tablas, { status: 200 });
  } catch (error) {
    console.error("Error al consultar las bases: ", error);
    return errorApi("No se pudieron obtener las bases de datos.", 500);
  }
}
