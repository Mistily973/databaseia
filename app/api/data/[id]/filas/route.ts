import { adminDb } from "@/lib/firebase-admin";
import { autorizar, errorApi, leerDatos } from "@/lib/api/api";
import { MAX_FILAS, idFila, leerFila } from "@/lib/api/data-server";
import type { Column } from "@/lib/dashboard/types";

export const runtime = "nodejs";

type Contexto = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Contexto) {
  const auth = await autorizar(request);
  if (auth instanceof Response) return auth;

  const datos = await leerDatos(request);

  try {
    const { id } = await params;
    const ref = adminDb.collection("bases").doc(id);

    // Transacción: dos altas al mismo tiempo no se pisan el número de orden
    const resultado = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.data()?.uid !== auth.uid)
        return "no_encontrada" as const;

      const base = snap.data()!;
      const valores = leerFila(datos, base.columns as Column[]);
      if (!valores) return "invalida" as const;

      const rowCount = base.rowCount as number;
      if (rowCount >= MAX_FILAS) return "limite" as const;

      const orden =
        typeof base.siguienteOrden === "number"
          ? base.siguienteOrden
          : rowCount;
      const filaRef = ref.collection("filas").doc(idFila(orden));

      tx.set(filaRef, { orden, valores });
      tx.update(ref, { rowCount: rowCount + 1, siguienteOrden: orden + 1 });
      return { id: filaRef.id };
    });

    if (resultado === "no_encontrada")
      return errorApi("Base de datos no encontrada.", 404);
    if (resultado === "invalida")
      return errorApi("Revisa los datos de la fila.", 400);
    if (resultado === "limite") {
      return errorApi(
        `Esta base ya tiene el máximo de ${MAX_FILAS} filas.`,
        400,
      );
    }
    return Response.json(resultado, { status: 201 });
  } catch (error) {
    console.error("Error al agregar la fila: ", error);
    return errorApi("No se pudo agregar la fila.", 500);
  }
}
