import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { autorizar, errorApi, leerDatos } from "@/lib/api/api";
import { autorizarAccion, leerFila, obtenerBase } from "@/lib/api/data-server";
import type { Column } from "@/lib/dashboard/types";

export const runtime = "nodejs";

type Contexto = { params: Promise<{ id: string; filaId: string }> };

export async function PUT(request: Request, { params }: Contexto) {
  const auth = await autorizarAccion(request, "editarFila");
  if (auth instanceof Response) return auth;

  const datos = await leerDatos(request);

  try {
    const { id, filaId } = await params;
    const base = await obtenerBase(id, auth.uid, auth.admin);
    if (!base) return errorApi("Base de datos no encontrada.", 404);

    const valores = leerFila(datos, base.datos.columns as Column[]);
    if (!valores) return errorApi("Revisa los datos de la fila.", 400);

    const filaRef = base.ref.collection("filas").doc(filaId);
    const fila = await filaRef.get();
    if (!fila.exists) return errorApi("Fila no encontrada.", 404);

    await filaRef.update({ valores });
    return Response.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("Error al editar la fila: ", error);
    return errorApi("No se pudo editar la fila.", 500);
  }
}

export async function DELETE(request: Request, { params }: Contexto) {
  const auth = await autorizarAccion(request, "eliminarFila");
  if (auth instanceof Response) return auth;

  try {
    const { id, filaId } = await params;
    const ref = adminDb.collection("bases").doc(id);
    const filaRef = ref.collection("filas").doc(filaId);

    const eliminada = await adminDb.runTransaction(async (tx) => {
      const [base, fila] = await Promise.all([tx.get(ref), tx.get(filaRef)]);
      const esDueno = base.data()?.uid === auth.uid;
      if (!base.exists || (!esDueno && !auth.admin) || !fila.exists)
        return false;

      tx.delete(filaRef);
      tx.update(ref, { rowCount: FieldValue.increment(-1) });
      return true;
    });

    if (!eliminada) return errorApi("Fila no encontrada.", 404);
    return Response.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("Error al eliminar la fila: ", error);
    return errorApi("No se pudo eliminar la fila.", 500);
  }
}
