"use client";

import DashboardButton from "./DashboardButton";
import type {
  DashboardUser,
  DashboardViewId,
  DatabaseTable,
} from "@/lib/dashboard/types";

interface DashboardOverviewProps {
  user: DashboardUser;
  tables: DatabaseTable[];
  queriesCount: number;
  whatsappConnected: boolean;
  onNav: (view: DashboardViewId) => void;
  onSelectTable: (table: DatabaseTable) => void;
  onDeleteTable: (tableId: string) => void;
  onLoadExamples: () => void;
  examplesPending: boolean;
  loadingExamples: boolean;
  puedeEliminar: boolean;
}

export default function DashboardOverview({
  user,
  tables,
  queriesCount,
  whatsappConnected,
  onNav,
  onSelectTable,
  onDeleteTable,
  onLoadExamples,
  examplesPending,
  loadingExamples,
  puedeEliminar,
}: DashboardOverviewProps) {
  const totalRows = tables.reduce((a, t) => a + t.rowCount, 0);

  const stats = [
    { label: "Bases de datos", value: tables.length, icon: "🗄️" },
    {
      label: "Total de registros",
      value: totalRows.toLocaleString("es-MX"),
      icon: "📊",
    },
    { label: "Consultas hoy", value: queriesCount.toString(), icon: "💬" },
    {
      label: "Conexión WhatsApp",
      value: whatsappConnected ? "Activa" : "Pendiente",
      icon: "📱",
    },
  ];

  const todayLabel = new Date().toLocaleDateString("es-MX", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f5faf0]">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[#8fad78] text-sm capitalize">{todayLabel}</p>
          <h1 className="text-2xl font-bold text-[#1e3d0e] mt-1">
            Hola, {user.name.split(" ")[0]} 👋
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-white border border-[#c5e1a5] rounded-xl p-4 hover:shadow-sm transition-all"
          >
            <div className="text-xl mb-2">{s.icon}</div>
            <div className="text-xl font-bold text-[#1e3d0e] font-mono">
              {s.value}
            </div>
            <div className="text-xs text-[#8fad78] mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-[#1e3d0e]">
          Mis bases de datos
        </h2>
        <div className="flex items-center gap-2">
          {examplesPending && (
            <DashboardButton
              variant="secondary"
              onClick={onLoadExamples}
              disabled={loadingExamples}
            >
              {loadingExamples ? "Cargando…" : "✨ Cargar tablas de ejemplo"}
            </DashboardButton>
          )}
          <DashboardButton variant="primary" onClick={() => onNav("upload")}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path
                d="M7 1v12M1 7h12"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            Subir Excel
          </DashboardButton>
        </div>
      </div>
      <div className="flex justify-center gap-2">
        <DashboardButton variant="primary" onClick={() => onNav("upload")}>
          Subir archivo
        </DashboardButton>
        <DashboardButton
          variant="secondary"
          onClick={onLoadExamples}
          disabled={loadingExamples}
        >
          {loadingExamples ? "Cargando…" : "✨ Cargar tablas de ejemplo"}
        </DashboardButton>
      </div>

      {tables.length === 0 ? (
        <div className="bg-white border-2 border-dashed border-[#c5e1a5] rounded-xl p-12 text-center">
          <p className="text-4xl mb-3">📂</p>
          <p className="text-[#1e3d0e] font-semibold">
            Aún no tienes bases de datos
          </p>
          <p className="text-[#5c7a45] text-sm mt-1 mb-4">
            Sube tu primer archivo CSV o Excel para comenzar
          </p>
          <DashboardButton variant="primary" onClick={() => onNav("upload")}>
            Subir archivo
          </DashboardButton>
        </div>
      ) : (
        <div className="grid gap-3">
          {tables.map((t) => (
            <div
              key={t.id}
              onClick={() => onSelectTable(t)}
              className="bg-white border border-[#c5e1a5] rounded-xl p-4 flex items-center gap-4 hover:border-[#4a8c2a] hover:shadow-sm transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-lg bg-[#eef7e4] border border-[#c5e1a5] flex items-center justify-center text-[#4a8c2a] flex-shrink-0">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <rect
                    x="2"
                    y="2"
                    width="14"
                    height="3"
                    rx="1"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <rect
                    x="2"
                    y="7.5"
                    width="14"
                    height="3"
                    rx="1"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <rect
                    x="2"
                    y="13"
                    width="14"
                    height="3"
                    rx="1"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[#1e3d0e] group-hover:text-[#4a8c2a] transition-colors truncate">
                  {t.name.replace(/_/g, " ")}
                </p>
                <p className="text-xs text-[#8fad78] mt-0.5 truncate">
                  {t.fileName} · {t.columns.length} columnas ·{" "}
                  {t.rowCount.toLocaleString("es-MX")} registros
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="hidden sm:inline text-xs text-[#8fad78]">
                  {t.uploadedAt}
                </span>
                <DashboardButton
                  variant="secondary"
                  className="text-xs py-1 px-3"
                >
                  Ver →
                </DashboardButton>
                {puedeEliminar && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTable(t.id);
                    }}
                    title="Eliminar base de datos"
                    aria-label={`Eliminar ${t.name}`}
                    className="p-1.5 rounded-lg text-[#8fad78] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    🗑️
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[
          {
            icon: "💬",
            title: "Consultar con Chat IA",
            desc: "Haz preguntas en español y obtén respuestas instantáneas de tus datos.",
            view: "chat" as DashboardViewId,
            color: "border-violet-200 hover:border-violet-400",
          },
          {
            icon: "📱",
            title: "Conectar WhatsApp",
            desc: "Consulta tus bases de datos directamente desde WhatsApp.",
            view: "whatsapp" as DashboardViewId,
            color: "border-green-200 hover:border-green-400",
          },
        ].map((c) => (
          <div
            key={c.title}
            onClick={() => onNav(c.view)}
            className={`bg-white border rounded-xl p-5 flex gap-4 items-start cursor-pointer transition-all group ${c.color}`}
          >
            <div className="w-10 h-10 rounded-lg bg-[#eef7e4] border border-[#c5e1a5] flex items-center justify-center text-lg flex-shrink-0">
              {c.icon}
            </div>
            <div>
              <p className="font-semibold text-[#1e3d0e] group-hover:text-[#4a8c2a] transition-colors">
                {c.title}
              </p>
              <p className="text-xs text-[#8fad78] mt-1">{c.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
