"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import {
  agregarFila,
  crearTabla,
  editarFila,
  eliminarFila,
  eliminarTabla,
  listarTablas,
  obtenerTabla,
} from "@/lib/api/data-api";
import type {
  DashboardUser,
  DashboardViewId,
  DatabaseTable,
  WhatsAppState,
} from "@/lib/dashboard/types";
import { DEMO_TABLES } from "@/lib/dashboard/demoData";
import Sidebar from "./Sidebar";
import DashboardOverview from "./DashboardOverview";
import UploadView from "./UploadView";
import DatabaseView from "./DatabaseView";
import ChatView from "./ChatView";
import WhatsAppView from "./WhatsAppView";
import Logo from "@/components/ui/Logo";

const STORAGE_WA_KEY = "datai_dashboard_whatsapp_v1";
const STORAGE_QUERIES_KEY = "datai_dashboard_queries_v1";

type Fila = Record<string, string>;

const mensaje = (e: unknown, defecto: string) =>
  e instanceof Error ? e.message : defecto;

function Cargando({ texto }: { texto: string }) {
  return (
    <div
      role="status"
      className="flex flex-1 items-center justify-center bg-[#f5faf0] text-[#5c7a45]"
    >
      <div className="text-center">
        <p className="mb-3 animate-pulse text-4xl">🗄️</p>
        <p>{texto}</p>
      </div>
    </div>
  );
}

export default function DashboardShell() {
  const router = useRouter();
  const [view, setView] = useState<DashboardViewId>("dashboard");
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [tables, setTables] = useState<DatabaseTable[]>([]);
  const [cargadas, setCargadas] = useState<Record<string, boolean>>({});
  const [cargandoTablas, setCargandoTablas] = useState(true);
  const [activeTableId, setActiveTableId] = useState("");
  const [queriesCount, setQueriesCount] = useState(0);
  const [whatsappState, setWhatsappState] = useState<WhatsAppState>({
    step: "connect",
    phone: "+52 ",
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardandoBase, setGuardandoBase] = useState(false);
  const [cargandoEjemplos, setCargandoEjemplos] = useState(false);

  const enVuelo = useRef<Set<string>>(new Set());
  const yaCargo = useRef(false);
  const subiendo = useRef(false);

  /* ---------- Sesión y lista de bases ---------- */
  useEffect(() => {
    let activo = true;
    const unsub = onAuthStateChanged(getFirebaseAuth(), async (fbUser) => {
      if (!fbUser || yaCargo.current) return; // ProtectedRoute se encarga de redirigir
      yaCargo.current = true;

      const { claims } = await fbUser.getIdTokenResult();

      setUser({
        name: fbUser.displayName || fbUser.email?.split("@")[0] || "Usuario",
        email: fbUser.email || "",
        company: "",
        isDemo: false,
        isAdmin: claims.admin === true,
      });

      try {
        const lista = await listarTablas();
        if (!activo) return;
        setTables(lista);
        setActiveTableId((prev) => prev || lista[0]?.id || "");
      } catch (e) {
        if (activo)
          setError(mensaje(e, "No se pudieron cargar tus bases de datos."));
      } finally {
        if (activo) setCargandoTablas(false);
      }
    });
    return () => {
      activo = false;
      yaCargo.current = false;
      unsub();
    };
  }, []);

  /* ---------- WhatsApp y consultas (siguen guardándose en el navegador) ---------- */
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const wa = localStorage.getItem(STORAGE_WA_KEY);
        if (wa) setWhatsappState(JSON.parse(wa) as WhatsAppState);
        const q = localStorage.getItem(STORAGE_QUERIES_KEY);
        if (q && !Number.isNaN(Number(q))) setQueriesCount(Number(q));
      } catch {
        // almacenamiento dañado: se ignora
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_WA_KEY, JSON.stringify(whatsappState));
    } catch {
      // sin espacio: se ignora
    }
  }, [whatsappState, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_QUERIES_KEY, String(queriesCount));
    } catch {
      // sin espacio: se ignora
    }
  }, [queriesCount, hydrated]);

  /* ---------- Carga de filas bajo demanda ---------- */
  const cargarFilas = useCallback(async (id: string) => {
    if (enVuelo.current.has(id)) return;
    enVuelo.current.add(id);
    try {
      const completa = await obtenerTabla(id);
      setTables((prev) => prev.map((t) => (t.id === id ? completa : t)));
      setCargadas((prev) => ({ ...prev, [id]: true }));
    } catch (e) {
      setError(mensaje(e, "No se pudieron cargar los registros."));
    } finally {
      enVuelo.current.delete(id);
    }
  }, []);

  useEffect(() => {
    const necesarias =
      view === "database"
        ? tables.filter((t) => t.id === activeTableId)
        : view === "chat" || view === "whatsapp"
          ? tables
          : [];
    necesarias.forEach((t) => {
      if (!cargadas[t.id]) void cargarFilas(t.id);
    });
  }, [view, activeTableId, tables, cargadas, cargarFilas]);

  const activeTable =
    tables.find((t) => t.id === activeTableId) ?? tables[0] ?? null;
  const todasCargadas = tables.every((t) => cargadas[t.id]);

  /* ---------- Acciones ---------- */
  const handleLogout = useCallback(async () => {
    try {
      localStorage.removeItem(STORAGE_WA_KEY);
      localStorage.removeItem(STORAGE_QUERIES_KEY);
    } catch {
      // se ignora
    }
    try {
      await signOut(getFirebaseAuth());
    } catch {
      // se ignora
    }
    router.replace("/login");
  }, [router]);

  const handleUpload = async (tabla: DatabaseTable) => {
    if (subiendo.current) return;
    subiendo.current = true;
    setGuardandoBase(true);
    setError(null);
    try {
      const creada = await crearTabla({
        name: tabla.name,
        fileName: tabla.fileName,
        columns: tabla.columns,
        rows: tabla.rows,
      });
      const completa: DatabaseTable = { ...creada, rows: tabla.rows };
      setTables((prev) => [completa, ...prev]);
      setCargadas((prev) => ({ ...prev, [completa.id]: true }));
      setActiveTableId(completa.id);
      setView("database");
    } catch (e) {
      setError(mensaje(e, "No se pudo crear la base de datos."));
    } finally {
      subiendo.current = false;
      setGuardandoBase(false);
    }
  };
  const handleLoadExamples = async () => {
    if (cargandoEjemplos) return;
    setCargandoEjemplos(true);
    setError(null);
    try {
      for (const demo of DEMO_TABLES) {
        if (tables.some((t) => t.name === demo.name)) continue; // ya la tienes

        const creada = await crearTabla({
          name: demo.name,
          fileName: demo.fileName,
          columns: demo.columns,
          rows: demo.rows,
        });
        const completa: DatabaseTable = { ...creada, rows: demo.rows };

        setTables((prev) => [completa, ...prev]);
        setCargadas((prev) => ({ ...prev, [completa.id]: true }));
        setActiveTableId((prev) => prev || completa.id);
      }
    } catch (e) {
      setError(mensaje(e, "No se pudieron cargar las tablas de ejemplo."));
    } finally {
      setCargandoEjemplos(false);
    }
  };

  const handleDeleteTable = async (tableId: string) => {
    const tabla = tables.find((t) => t.id === tableId);
    if (!tabla) return;
    const nombre = tabla.name.replace(/_/g, " ");
    if (
      !window.confirm(
        `¿Eliminar la base "${nombre}"? Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await eliminarTabla(tableId);
      const restantes = tables.filter((t) => t.id !== tableId);
      setTables(restantes);
      if (activeTableId === tableId) setActiveTableId(restantes[0]?.id ?? "");
    } catch (e) {
      setError(mensaje(e, "No se pudo eliminar la base de datos."));
    }
  };

  const handleAddRow = async (tableId: string, row: Fila): Promise<boolean> => {
    setError(null);
    try {
      const { id } = await agregarFila(tableId, row);
      setTables((prev) =>
        prev.map((t) =>
          t.id === tableId
            ? {
                ...t,
                rows: [...t.rows, row],
                rowIds: [...(t.rowIds ?? []), id],
                rowCount: t.rowCount + 1,
              }
            : t,
        ),
      );
      return true;
    } catch (e) {
      setError(mensaje(e, "No se pudo agregar la fila."));
      return false;
    }
  };

  const handleEditRow = async (
    tableId: string,
    rowIndex: number,
    row: Fila,
  ): Promise<boolean> => {
    const filaId = tables.find((t) => t.id === tableId)?.rowIds?.[rowIndex];
    if (!filaId) {
      setError(
        "No se pudo identificar la fila. Recarga la página e inténtalo de nuevo.",
      );
      return false;
    }
    setError(null);
    try {
      await editarFila(tableId, filaId, row);
      setTables((prev) =>
        prev.map((t) =>
          t.id === tableId
            ? { ...t, rows: t.rows.map((r, i) => (i === rowIndex ? row : r)) }
            : t,
        ),
      );
      return true;
    } catch (e) {
      setError(mensaje(e, "No se pudo guardar la fila."));
      return false;
    }
  };

  const handleDeleteRow = async (tableId: string, rowIndex: number) => {
    const filaId = tables.find((t) => t.id === tableId)?.rowIds?.[rowIndex];
    if (!filaId) {
      setError(
        "No se pudo identificar la fila. Recarga la página e inténtalo de nuevo.",
      );
      return;
    }
    setError(null);
    try {
      await eliminarFila(tableId, filaId);
      setTables((prev) =>
        prev.map((t) =>
          t.id === tableId
            ? {
                ...t,
                rows: t.rows.filter((_, i) => i !== rowIndex),
                rowIds: (t.rowIds ?? []).filter((_, i) => i !== rowIndex),
                rowCount: Math.max(0, t.rowCount - 1),
              }
            : t,
        ),
      );
    } catch (e) {
      setError(mensaje(e, "No se pudo eliminar la fila."));
    }
  };

  const handleSelectTable = (t: DatabaseTable) => {
    setActiveTableId(t.id);
    setView("database");
  };

  const handleNav = (nextView: DashboardViewId) => {
    if (nextView === "database" && !activeTable && tables.length > 0) {
      setActiveTableId(tables[0].id);
    }
    setView(nextView);
  };

  if (!user || cargandoTablas) {
    return (
      <div className="flex h-screen bg-[#f5faf0]">
        <Cargando texto="Cargando tu espacio de trabajo…" />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#f5faf0] text-[#1e3d0e]">
      <Sidebar
        current={view}
        onNav={handleNav}
        user={user}
        onLogout={handleLogout}
        tables={tables}
        activeTable={activeTable}
        onSelectTable={handleSelectTable}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Barra superior en móvil */}
        <header className="flex items-center justify-between border-b border-[#c5e1a5] bg-white px-4 py-3 md:hidden">
          <Logo />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-[#c5e1a5] bg-[#eef7e4] px-3 py-1.5 text-sm font-semibold text-[#1e3d0e]"
            aria-label="Abrir menú"
          >
            ☰ Menú
          </button>
        </header>

        <main className="flex flex-1 flex-col overflow-hidden">
          {error && (
            <div
              role="alert"
              className="mx-6 mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Cerrar aviso"
                className="font-semibold"
              >
                ✕
              </button>
            </div>
          )}

          {guardandoBase && (
            <div
              role="status"
              className="mx-6 mt-4 rounded-xl border border-[#c5e1a5] bg-[#eef7e4] px-4 py-3 text-sm text-[#1e3d0e]"
            >
              Guardando tu base de datos…
            </div>
          )}

          {view === "dashboard" && (
            <DashboardOverview
              user={user}
              tables={tables}
              queriesCount={queriesCount}
              whatsappConnected={whatsappState.step === "connected"}
              onNav={handleNav}
              onSelectTable={handleSelectTable}
              onDeleteTable={handleDeleteTable}
              onLoadExamples={handleLoadExamples}
              examplesPending={DEMO_TABLES.some(
                (d) => !tables.some((t) => t.name === d.name),
              )}
              loadingExamples={cargandoEjemplos}
              puedeEliminar={user.isAdmin === true}
            />
          )}

          {view === "upload" && <UploadView onUpload={handleUpload} />}

          {view === "database" && activeTable && (
            <DatabaseView
              key={activeTable.id}
              table={activeTable}
              cargandoFilas={!cargadas[activeTable.id]}
              onChat={() => setView("chat")}
              onWhatsApp={() => setView("whatsapp")}
              onAddRow={handleAddRow}
              onEditRow={handleEditRow}
              onDeleteRow={handleDeleteRow}
              puedeEliminar={user.isAdmin === true}
            />
          )}

          {view === "database" && !activeTable && (
            <div className="flex flex-1 items-center justify-center text-[#8fad78]">
              <div className="text-center">
                <p className="mb-3 text-4xl">🗄️</p>
                <p>Selecciona o sube una base de datos para comenzar</p>
              </div>
            </div>
          )}

          {view === "chat" &&
            (todasCargadas ? (
              <ChatView
                tables={tables}
                initialTableId={activeTable?.id}
                onQuerySent={() => setQueriesCount((c) => c + 1)}
              />
            ) : (
              <Cargando texto="Cargando tus datos…" />
            ))}

          {view === "whatsapp" &&
            (todasCargadas ? (
              <WhatsAppView
                state={whatsappState}
                onChangeState={setWhatsappState}
                activeTable={activeTable}
                onQuerySent={() => setQueriesCount((c) => c + 1)}
              />
            ) : (
              <Cargando texto="Cargando tus datos…" />
            ))}
        </main>
      </div>
    </div>
  );
}
