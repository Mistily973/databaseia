"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { DEMO_TABLES } from "@/lib/dashboard/demoData";
import type {
  DashboardUser,
  DashboardViewId,
  DatabaseTable,
  WhatsAppState,
} from "@/lib/dashboard/types";
import Sidebar from "./Sidebar";
import DashboardOverview from "./DashboardOverview";
import UploadView from "./UploadView";
import DatabaseView from "./DatabaseView";
import ChatView from "./ChatView";
import WhatsAppView from "./WhatsAppView";
import Logo from "@/components/ui/Logo";

const STORAGE_TABLES_KEY = "datai_dashboard_tables_v1";
const STORAGE_WA_KEY = "datai_dashboard_whatsapp_v1";
const STORAGE_QUERIES_KEY = "datai_dashboard_queries_v1";

const DEFAULT_DEMO_USER: DashboardUser = {
  name: "Invitado Demo",
  email: "demo@datai.app",
  company: "Mi Negocio",
  isDemo: true,
};

export default function DashboardShell() {
  const router = useRouter();
  const [view, setView] = useState<DashboardViewId>("dashboard");
  const [user, setUser] = useState<DashboardUser>(DEFAULT_DEMO_USER);
  const [tables, setTables] = useState<DatabaseTable[]>(DEMO_TABLES);
  const [activeTableId, setActiveTableId] = useState<string>(DEMO_TABLES[0].id);
  const [queriesCount, setQueriesCount] = useState<number>(24);
  const [whatsappState, setWhatsappState] = useState<WhatsAppState>({
    step: "connect",
    phone: "+52 ",
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate persisted state from localStorage on client
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedTables = localStorage.getItem(STORAGE_TABLES_KEY);
        if (savedTables) {
          const parsed = JSON.parse(savedTables) as DatabaseTable[];
          if (Array.isArray(parsed)) {
            setTables(parsed);
            if (parsed[0]) setActiveTableId(parsed[0].id);
          }
        }
        const savedWa = localStorage.getItem(STORAGE_WA_KEY);
        if (savedWa) {
          setWhatsappState(JSON.parse(savedWa) as WhatsAppState);
        }
        const savedQueries = localStorage.getItem(STORAGE_QUERIES_KEY);
        if (savedQueries) {
          const n = Number(savedQueries);
          if (!Number.isNaN(n)) setQueriesCount(n);
        }
      } catch {
        // Ignore malformed storage
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Persist tables, WhatsApp state, and query count
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_TABLES_KEY, JSON.stringify(tables));
    } catch {
      // Ignore storage quota errors
    }
  }, [tables, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_WA_KEY, JSON.stringify(whatsappState));
    } catch {
      // Ignore storage quota errors
    }
  }, [whatsappState, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_QUERIES_KEY, String(queriesCount));
    } catch {
      // Ignore storage quota errors
    }
  }, [queriesCount, hydrated]);

  // Listen to Firebase Auth state gracefully
  useEffect(() => {
    try {
      const auth = getFirebaseAuth();
      const unsub = onAuthStateChanged(auth, (fbUser) => {
        if (fbUser) {
          setUser({
            name: fbUser.displayName || fbUser.email?.split("@")[0] || "Usuario",
            email: fbUser.email || "",
            company: "Mi Empresa",
            isDemo: false,
          });
        } else {
          setUser(DEFAULT_DEMO_USER);
        }
      });
      return () => unsub();
    } catch {
      // Firebase not configured in env; stay in demo mode
      return undefined;
    }
  }, []);

  const activeTable =
    tables.find((t) => t.id === activeTableId) ?? tables[0] ?? null;

  const handleLogout = useCallback(async () => {
    try {
      const auth = getFirebaseAuth();
      await signOut(auth);
    } catch {
      // Ignore if Firebase isn't configured
    }
    router.push("/");
  }, [router]);

  const handleUpload = (table: DatabaseTable) => {
    setTables((prev) => [table, ...prev]);
    setActiveTableId(table.id);
    setView("database");
  };

  const handleDeleteTable = (tableId: string) => {
    setTables((prev) => {
      const next = prev.filter((t) => t.id !== tableId);
      if (activeTableId === tableId) {
        setActiveTableId(next[0]?.id ?? "");
      }
      return next;
    });
  };

  const handleAddRow = (tableId: string, row: Record<string, string>) => {
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId
          ? { ...t, rows: [...t.rows, row], rowCount: t.rowCount + 1 }
          : t,
      ),
    );
  };

  const handleDeleteRow = (tableId: string, rowIndex: number) => {
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId
          ? {
              ...t,
              rows: t.rows.filter((_, idx) => idx !== rowIndex),
              rowCount: Math.max(0, t.rowCount - 1),
            }
          : t,
      ),
    );
  };

  const handleResetDemo = () => {
    setTables(DEMO_TABLES);
    setActiveTableId(DEMO_TABLES[0].id);
    setQueriesCount(24);
    setWhatsappState({ step: "connect", phone: "+52 " });
  };

  const handleNav = (nextView: DashboardViewId) => {
    if (nextView === "database" && !activeTable && tables.length > 0) {
      setActiveTableId(tables[0].id);
    }
    setView(nextView);
  };

  return (
    <div className="flex h-screen bg-[#f5faf0] text-[#1e3d0e] overflow-hidden">
      <Sidebar
        current={view}
        onNav={handleNav}
        user={user}
        onLogout={handleLogout}
        tables={tables}
        activeTable={activeTable}
        onSelectTable={(t) => {
          setActiveTableId(t.id);
          setView("database");
        }}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile top bar */}
        <header className="md:hidden px-4 py-3 bg-white border-b border-[#c5e1a5] flex items-center justify-between">
          <Logo />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="px-3 py-1.5 rounded-lg border border-[#c5e1a5] text-sm font-semibold text-[#1e3d0e] bg-[#eef7e4]"
            aria-label="Abrir menú"
          >
            ☰ Menú
          </button>
        </header>

        <main className="flex-1 flex flex-col overflow-hidden">
          {view === "dashboard" && (
            <DashboardOverview
              user={user}
              tables={tables}
              queriesCount={queriesCount}
              whatsappConnected={whatsappState.step === "connected"}
              onNav={handleNav}
              onSelectTable={(t) => {
                setActiveTableId(t.id);
                setView("database");
              }}
              onDeleteTable={handleDeleteTable}
              onResetDemo={handleResetDemo}
            />
          )}

          {view === "upload" && <UploadView onUpload={handleUpload} />}

          {view === "database" && activeTable && (
            <DatabaseView
              table={activeTable}
              onChat={() => setView("chat")}
              onWhatsApp={() => setView("whatsapp")}
              onAddRow={handleAddRow}
              onDeleteRow={handleDeleteRow}
            />
          )}

          {view === "database" && !activeTable && (
            <div className="flex-1 flex items-center justify-center text-[#8fad78]">
              <div className="text-center">
                <p className="text-4xl mb-3">🗄️</p>
                <p>Selecciona o sube una base de datos para comenzar</p>
              </div>
            </div>
          )}

          {view === "chat" && (
            <ChatView
              tables={tables}
              initialTableId={activeTable?.id}
              onQuerySent={() => setQueriesCount((c) => c + 1)}
            />
          )}

          {view === "whatsapp" && (
            <WhatsAppView
              state={whatsappState}
              onChangeState={setWhatsappState}
              activeTable={activeTable}
              onQuerySent={() => setQueriesCount((c) => c + 1)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
