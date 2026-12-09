import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } =
  process.env;

if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
  console.error(
    "Faltan variables FIREBASE_*. Ejecuta con: node --env-file=.env.local scripts/crear-admin.mjs correo",
  );
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId: FIREBASE_PROJECT_ID,
    clientEmail: FIREBASE_CLIENT_EMAIL,
    privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  }),
});

const auth = getAuth();

async function cambiarAdmin(email, admin) {
  const usuario = await auth.getUserByEmail(email);

  const claims = { ...usuario.customClaims };
  if (admin) claims.admin = true;
  else delete claims.admin;
  await auth.setCustomUserClaims(usuario.uid, claims);

  // Al quitar el permiso se cierran sus sesiones para que no lo conserve
  if (!admin) await auth.revokeRefreshTokens(usuario.uid);

  console.log(admin ? "Administrador asignado." : "Administrador revocado.");
  console.log("Correo:", usuario.email);
  console.log("UID:", usuario.uid);
}

const [email, opcion] = process.argv.slice(2);

if (!email) {
  console.error(
    "Uso: node --env-file=.env.local scripts/crear-admin.mjs correo [--quitar]",
  );
  process.exit(1);
}

try {
  await cambiarAdmin(email, opcion !== "--quitar");
} catch (error) {
  console.error("Error:", error.message);
  process.exitCode = 1;
}
