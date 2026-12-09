import { adminAuth } from "@/lib/firebase-admin";

export function errorApi(mensaje: string, status: number) {
  return Response.json({ mensaje }, { status });
}

export async function autorizar(
  request: Request,
): Promise<{ uid: string; admin: boolean } | Response> {
  const [tipo, token] = (request.headers.get("authorization") ?? "").split(" ");
  if (tipo !== "Bearer" || !token) {
    return errorApi("No autorizado.", 401);
  }
  try {
    // true = rechaza tokens de sesiones revocadas
    const decodificado = await adminAuth.verifyIdToken(token, true);
    return { uid: decodificado.uid, admin: decodificado.admin === true };
  } catch {
    return errorApi("Sesión inválida o expirada.", 401);
  }
}

export async function autorizarAdmin(
  request: Request,
): Promise<{ uid: string; admin: true } | Response> {
  const auth = await autorizar(request);
  if (auth instanceof Response) return auth;
  if (!auth.admin)
    return errorApi("Solo un administrador puede hacer esto.", 403);
  return { uid: auth.uid, admin: true };
}

// Lee el JSON del cuerpo; devuelve null si viene vacío o roto
export async function leerDatos(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
