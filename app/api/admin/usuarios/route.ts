import { adminAuth } from "@/lib/firebase-admin";
import { autorizarAdmin, errorApi, leerDatos } from "@/lib/api/api";

export const runtime = "nodejs";

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const auth = await autorizarAdmin(request);
  if (auth instanceof Response) return auth;

  const cuerpo = await leerDatos(request);
  const datos = (
    typeof cuerpo === "object" && cuerpo !== null ? cuerpo : {}
  ) as Record<string, unknown>;

  const email =
    typeof datos.email === "string" ? datos.email.trim().toLowerCase() : "";
  if (!CORREO.test(email) || typeof datos.admin !== "boolean") {
    return errorApi("Indica un correo válido y si será administrador.", 400);
  }

  try {
    const usuario = await adminAuth.getUserByEmail(email);

    // Evita quedarse sin administradores por accidente
    if (usuario.uid === auth.uid && datos.admin === false) {
      return errorApi("No puedes quitarte el permiso a ti mismo.", 400);
    }

    const claims = { ...usuario.customClaims };
    if (datos.admin) claims.admin = true;
    else delete claims.admin;
    await adminAuth.setCustomUserClaims(usuario.uid, claims);

    if (!datos.admin) await adminAuth.revokeRefreshTokens(usuario.uid);

    return Response.json(
      { ok: true, email: usuario.email, admin: datos.admin },
      { status: 200 },
    );
  } catch (error) {
    const codigo = (error as { code?: string }).code;
    if (codigo === "auth/user-not-found") {
      return errorApi("Ese correo no tiene una cuenta registrada.", 404);
    }
    console.error("Error al cambiar administrador: ", error);
    return errorApi("No se pudo cambiar el permiso.", 500);
  }
}
