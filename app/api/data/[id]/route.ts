import { adminDb } from "@/lib/firebase-admin";
import { autorizar, errorApi } from "@/lib/api/api";
import { MAX_FILAS, obtenerBase, autorizarAccion } from "@/lib/api/data-server";
import type { Column, DatabaseTable } from "@/lib/dashboard/types";

export const runtime = "nodejs";

type Contexto = { params: Promise<{ id: string }> };

// Devuelve la tabla completa (con filas) para verla y consultarla
export async function GET(request: Request, { params }: Contexto) {
  const auth = await autorizar(request);
  if (auth instanceof Response) return auth;

  try {
    const { id } = await params;
    const base = await obtenerBase(id, auth.uid);
    if (!base) return errorApi("Base de datos no encontrada.", 404);

    const columns = base.datos.columns as Column[];
    const filasSnap = await base.ref
      .collection("filas")
      .orderBy("orden")
      .limit(MAX_FILAS)
      .get();

    const rows = filasSnap.docs.map((doc) => {
      const valores = doc.data().valores as string[];
      const fila: Record<string, string> = {};
      columns.forEach((c, i) => {
        fila[c.name] = valores[i] ?? "";
      });
      return fila;
    });

    const tabla: DatabaseTable = {
      id,
      name: base.datos.name,
      fileName: base.datos.fileName,
      uploadedAt: base.datos.uploadedAt,
      rowCount: base.datos.rowCount,
      columns,
      rows,
      rowIds: filasSnap.docs.map((doc) => doc.id),
    };
    return Response.json(tabla, { status: 200 });
  } catch (error) {
    console.error("Error al consultar la base: ", error);
    return errorApi("No se pudo obtener la base de datos.", 500);
  }
}

export async function DELETE(request: Request, { params }: Contexto) {
  const auth = await autorizarAccion(request, "eliminarBase");
  if (auth instanceof Response) return auth;

  try {
    const { id } = await params;
    const base = await obtenerBase(id, auth.uid, auth.admin);
    if (!base) return errorApi("Base de datos no encontrada.", 404);

    await adminDb.recursiveDelete(base.ref);
    return Response.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("Error al eliminar la base: ", error);
    return errorApi("No se pudo eliminar la base de datos.", 500);
  }
}
