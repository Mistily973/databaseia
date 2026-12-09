"use client";

import { useMemo, useState, type FormEvent } from "react";
import ColumnCard from "./ColumnCard";
import DashboardButton from "./DashboardButton";
import { rowsToCsv } from "@/lib/dashboard/csvParser";
import {
  TYPE_BADGE,
  TYPE_ICON,
  TYPE_ICON_BG,
  TYPE_LABEL,
} from "@/lib/dashboard/demoData";
import type { Column, DatabaseTable } from "@/lib/dashboard/types";

type Fila = Record<string, string>;
type Formulario = { modo: "agregar" } | { modo: "editar"; indice: number };

interface DatabaseViewProps {
  table: DatabaseTable;
  cargandoFilas: boolean;
  onChat: () => void;
  onWhatsApp: () => void;
  onAddRow: (tableId: string, row: Fila) => Promise<boolean>;
  onEditRow: (tableId: string, rowIndex: number, row: Fila) => Promise<boolean>;
  onDeleteRow: (tableId: string, rowIndex: number) => Promise<void>;
  puedeEliminar: boolean;
}

const REGEX_FECHA = [
  /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/,
  /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/,
];

function validarFila(columns: Column[], valores: Fila): string | null {
  for (const c of columns) {
    const v = (valores[c.name] ?? "").trim();
    const nombre = c.name.replace(/_/g, " ");
    if (v === "") {
      if (!c.nullable) return `"${nombre}" es obligatorio.`;
      continue;
    }
    if (c.type === "NUMBER" && Number.isNaN(Number(v.replace(/[$,\s]/g, "")))) {
      return `"${nombre}" debe ser un número.`;
    }
    if (c.type === "DATE" && !REGEX_FECHA.some((r) => r.test(v))) {
      return `"${nombre}" debe ser una fecha (por ejemplo 2026-03-14).`;
    }
  }
  return null;
}

export default function DatabaseView({
  table,
  cargandoFilas,
  onChat,
  onWhatsApp,
  onAddRow,
  onEditRow,
  onDeleteRow,
  puedeEliminar,
}: DatabaseViewProps) {
  const [tab, setTab] = useState<"data" | "columns">("data");
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [newRow, setNewRow] = useState<Fila>({});
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const indexedRows = useMemo(
    () => table.rows.map((row, originalIndex) => ({ row, originalIndex })),
    [table.rows],
  );

  const filteredRows = useMemo(() => {
    const q = search.toLowerCase().trim();
    const filtered = q
      ? indexedRows.filter(({ row }) =>
          Object.values(row).some((v) => v.toLowerCase().includes(q)),
        )
      : indexedRows;

    if (!sortCol) return filtered;

    const colMeta = table.columns.find((c) => c.name === sortCol);
    return [...filtered].sort((a, b) => {
      const va = a.row[sortCol] ?? "";
      const vb = b.row[sortCol] ?? "";
      if (colMeta?.type === "NUMBER") {
        const na = Number(va.replace(/[$,\s]/g, "")) || 0;
        const nb = Number(vb.replace(/[$,\s]/g, "")) || 0;
        return sortDir === "asc" ? na - nb : nb - na;
      }
      return sortDir === "asc"
        ? va.localeCompare(vb, "es")
        : vb.localeCompare(va, "es");
    });
  }, [indexedRows, search, sortCol, sortDir, table.columns]);

  const typeSummary = useMemo(
    () =>
      table.columns.reduce(
        (acc, col) => {
          acc[col.type] = (acc[col.type] ?? 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      ),
    [table.columns],
  );

  const toggleSort = (colName: string) => {
    if (sortCol === colName) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(colName);
      setSortDir("asc");
    }
  };

  const handleExportCsv = () => {
    const csv = rowsToCsv({
      columns: table.columns,
      rows: filteredRows.map((item) => item.row),
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${table.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenAddModal = () => {
    const empty: Fila = {};
    table.columns.forEach((c) => {
      empty[c.name] = "";
    });
    setNewRow(empty);
    setErrorForm(null);
    setFormulario({ modo: "agregar" });
  };

  const handleOpenEditModal = (indice: number) => {
    const fila = table.rows[indice] ?? {};
    const inicial: Fila = {};
    table.columns.forEach((c) => {
      const v = fila[c.name] ?? "";
      inicial[c.name] = v === "—" ? "" : v;
    });
    setNewRow(inicial);
    setErrorForm(null);
    setFormulario({ modo: "editar", indice });
  };

  const handleCloseModal = () => {
    if (guardando) return;
    setFormulario(null);
    setErrorForm(null);
  };

  const handleSubmitRow = async (e: FormEvent) => {
    e.preventDefault();
    if (!formulario || guardando) return;

    const error = validarFila(table.columns, newRow);
    if (error) {
      setErrorForm(error);
      return;
    }

    const limpio: Fila = {};
    table.columns.forEach((c) => {
      limpio[c.name] = (newRow[c.name] ?? "").trim();
    });

    setGuardando(true);
    setErrorForm(null);
    const ok =
      formulario.modo === "editar"
        ? await onEditRow(table.id, formulario.indice, limpio)
        : await onAddRow(table.id, limpio);
    setGuardando(false);

    if (ok) setFormulario(null);
    else
      setErrorForm(
        "No se pudo guardar. Revisa el aviso rojo en la parte superior.",
      );
  };

  const handleDelete = async (indice: number) => {
    if (
      !window.confirm("¿Eliminar esta fila? Esta acción no se puede deshacer.")
    )
      return;
    setGuardando(true);
    await onDeleteRow(table.id, indice);
    setGuardando(false);
  };

  const gridCols = `repeat(${table.columns.length}, minmax(130px, 1fr)) 88px`;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#f5faf0]">
      <div className="px-6 py-4 border-b border-[#c5e1a5] bg-white flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-lg font-bold text-[#1e3d0e]">
            {table.name.replace(/_/g, " ")}
          </h1>
          <p className="text-xs text-[#8fad78]">
            {table.rowCount.toLocaleString("es-MX")} filas ·{" "}
            {table.columns.length} columnas · subido el {table.uploadedAt}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <DashboardButton variant="secondary" onClick={onChat}>
            <span>💬</span> Preguntar con IA
          </DashboardButton>
          <DashboardButton variant="secondary" onClick={onWhatsApp}>
            <span>📱</span> WhatsApp
          </DashboardButton>
        </div>
      </div>

      <div className="px-6 py-3 border-b border-[#c5e1a5] bg-white flex items-center gap-3 overflow-x-auto">
        <span className="text-xs text-[#8fad78] flex-shrink-0">
          Tipo de datos:
        </span>
        {Object.entries(typeSummary).map(([type, count]) => {
          const colType = type as DatabaseTable["columns"][number]["type"];
          return (
            <span
              key={type}
              className={`flex-shrink-0 flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${TYPE_BADGE[colType]}`}
            >
              {TYPE_ICON[colType]} {TYPE_LABEL[colType]}{" "}
              <span className="opacity-60">({count})</span>
            </span>
          );
        })}
      </div>

      <div className="px-6 border-b border-[#c5e1a5] bg-white flex gap-1 pt-3">
        {(
          [
            ["data", "📋 Ver datos"],
            ["columns", "🗂️ Columnas"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-all -mb-px border-t border-x cursor-pointer ${
              tab === id
                ? "border-[#c5e1a5] border-b-white bg-white text-[#1e3d0e]"
                : "border-transparent text-[#5c7a45] hover:text-[#1e3d0e]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto p-6">
        {tab === "data" && (
          <div className="flex flex-col gap-4 h-full">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <svg
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8fad78]"
                    width="14"
                    height="14"
                    viewBox="0 0 14 14"
                    fill="none"
                  >
                    <circle
                      cx="6"
                      cy="6"
                      r="4.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M10 10l2.5 2.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </svg>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar un dato…"
                    aria-label="Buscar un dato"
                    className="bg-white border border-[#c5e1a5] rounded-lg pl-8 pr-3 py-2 text-sm text-[#1e3d0e] placeholder-[#8fad78] focus:outline-none focus:border-[#4a8c2a] focus:ring-2 focus:ring-[#c5e1a5] w-56 transition-all"
                  />
                </div>
                {search && (
                  <span className="text-xs text-[#8fad78]">
                    {filteredRows.length} resultado
                    {filteredRows.length !== 1 ? "s" : ""}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <DashboardButton
                  variant="secondary"
                  onClick={handleExportCsv}
                  disabled={cargandoFilas || table.rows.length === 0}
                  className="text-xs py-1.5 px-3"
                >
                  ⬇️ Exportar CSV
                </DashboardButton>
                <DashboardButton
                  variant="primary"
                  onClick={handleOpenAddModal}
                  disabled={cargandoFilas || guardando}
                  className="text-xs py-1.5 px-3"
                >
                  + Agregar fila
                </DashboardButton>
              </div>
            </div>

            {cargandoFilas ? (
              <div
                role="status"
                className="rounded-2xl border border-[#c5e1a5] bg-white py-12 text-center text-sm text-[#5c7a45]"
              >
                Cargando registros…
              </div>
            ) : (
              <div className="overflow-auto rounded-2xl border border-[#c5e1a5] flex-1 bg-white">
                <div
                  className="grid gap-px bg-[#f5faf0] border-b border-[#c5e1a5] sticky top-0 z-10 min-w-max"
                  style={{ gridTemplateColumns: gridCols }}
                >
                  {table.columns.map((col) => (
                    <button
                      key={col.name}
                      type="button"
                      onClick={() => toggleSort(col.name)}
                      className="px-4 py-3 flex items-center gap-2 text-left hover:bg-[#eef7e4] transition-colors cursor-pointer"
                      title="Ordenar por esta columna"
                    >
                      <div
                        className={`w-6 h-6 rounded-md flex items-center justify-center text-sm flex-shrink-0 ${TYPE_ICON_BG[col.type]}`}
                      >
                        {TYPE_ICON[col.type]}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#1e3d0e] leading-tight truncate">
                          {col.name.replace(/_/g, " ")}
                        </p>
                        <p className="text-[10px] text-[#8fad78]">
                          {TYPE_LABEL[col.type]}
                        </p>
                      </div>
                      {sortCol === col.name && (
                        <span className="text-[10px] text-[#4a8c2a] font-bold">
                          {sortDir === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </button>
                  ))}
                  <div className="px-2 py-3 flex items-center justify-center text-[10px] font-semibold text-[#8fad78]">
                    Acciones
                  </div>
                </div>

                <div className="divide-y divide-[#f0fae6] min-w-max">
                  {filteredRows.length === 0 ? (
                    <div className="py-12 text-center text-[#8fad78] text-sm">
                      {search
                        ? `No se encontró "${search}" en ninguna columna`
                        : "Esta tabla aún no tiene registros"}
                    </div>
                  ) : (
                    filteredRows.map(({ row, originalIndex }, i) => (
                      <div
                        key={originalIndex}
                        className={`grid hover:bg-[#eef7e4]/40 transition-colors ${
                          i % 2 === 0 ? "bg-white" : "bg-[#fafdf7]"
                        }`}
                        style={{ gridTemplateColumns: gridCols }}
                      >
                        {table.columns.map((col) => {
                          const val = row[col.name] ?? "";
                          const hl = search.toLowerCase();
                          const isMatch = hl && val.toLowerCase().includes(hl);
                          return (
                            <div
                              key={col.name}
                              className={`px-4 py-3 text-sm ${
                                isMatch ? "bg-[#eef7e4]" : ""
                              }`}
                            >
                              <span
                                className={
                                  isMatch
                                    ? "text-[#3a7020] font-semibold"
                                    : "text-[#1e3d0e]"
                                }
                              >
                                {val || (
                                  <span className="text-[#8fad78] text-xs">
                                    —
                                  </span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                        <div className="px-2 py-2 flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(originalIndex)}
                            disabled={guardando}
                            title="Editar fila"
                            aria-label="Editar fila"
                            className="p-1.5 rounded-lg text-[#8fad78] hover:text-[#1e3d0e] hover:bg-[#eef7e4] transition-colors cursor-pointer disabled:opacity-40"
                          >
                            ✏️
                          </button>
                          {puedeEliminar && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(originalIndex)}
                              disabled={guardando}
                              title="Eliminar fila"
                              aria-label="Eliminar fila"
                              className="p-1.5 rounded-lg text-[#8fad78] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-40"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <p className="text-xs text-[#8fad78]">
              Mostrando {filteredRows.length} de{" "}
              {table.rowCount.toLocaleString("es-MX")} filas.
            </p>
          </div>
        )}

        {tab === "columns" && (
          <div className="flex flex-col gap-5">
            <div className="bg-white border border-[#c5e1a5] rounded-2xl p-5">
              <p className="text-sm font-semibold text-[#1e3d0e] mb-1">
                ¿Qué información contiene esta base de datos?
              </p>
              <p className="text-xs text-[#5c7a45] leading-relaxed">
                Tu archivo{" "}
                <span className="text-[#1e3d0e]">{table.fileName}</span> tiene{" "}
                <span className="text-[#4a8c2a] font-semibold">
                  {table.columns.length} tipos de información
                </span>{" "}
                organizados en columnas.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {table.columns.map((col) => (
                <ColumnCard key={col.name} col={col} />
              ))}
            </div>
            <div className="bg-white border border-[#c5e1a5] rounded-2xl p-5">
              <p className="text-sm font-semibold text-[#1e3d0e] mb-3">
                ¿Cómo está organizada la información?
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(typeSummary).map(([type, count]) => {
                  const colType =
                    type as DatabaseTable["columns"][number]["type"];
                  return (
                    <div
                      key={type}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm ${TYPE_BADGE[colType]}`}
                    >
                      <span>{TYPE_ICON[colType]}</span>
                      <span className="font-medium">
                        {count} columna{count > 1 ? "s" : ""} de{" "}
                        {TYPE_LABEL[colType]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {formulario && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-2xl border border-[#c5e1a5] max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#1e3d0e]">
                {formulario.modo === "editar"
                  ? `Editar fila ${formulario.indice + 1}`
                  : `Agregar registro a ${table.name.replace(/_/g, " ")}`}
              </h2>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Cerrar"
                className="text-[#5c7a45] hover:text-[#1e3d0e] p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmitRow} className="space-y-3">
              {table.columns.map((col) => (
                <div key={col.name} className="flex flex-col gap-1">
                  <label
                    htmlFor={`campo-${col.name}`}
                    className="text-xs font-semibold text-[#5c7a45]"
                  >
                    {col.name.replace(/_/g, " ")}{" "}
                    <span className="text-[#8fad78] font-normal">
                      ({TYPE_LABEL[col.type]})
                    </span>
                  </label>
                  <input
                    id={`campo-${col.name}`}
                    type="text"
                    value={newRow[col.name] ?? ""}
                    onChange={(e) =>
                      setNewRow((prev) => ({
                        ...prev,
                        [col.name]: e.target.value,
                      }))
                    }
                    placeholder={`Ej: ${col.sample}`}
                    className="w-full bg-white border border-[#c5e1a5] rounded-lg px-3 py-2 text-sm text-[#1e3d0e] focus:outline-none focus:border-[#4a8c2a] focus:ring-2 focus:ring-[#c5e1a5]"
                  />
                </div>
              ))}

              {errorForm && (
                <p role="alert" className="text-sm text-red-600">
                  {errorForm}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <DashboardButton
                  variant="ghost"
                  onClick={handleCloseModal}
                  disabled={guardando}
                >
                  Cancelar
                </DashboardButton>
                <DashboardButton
                  type="submit"
                  variant="primary"
                  disabled={guardando}
                >
                  {guardando ? "Guardando…" : "Guardar registro"}
                </DashboardButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
