"use client";

import { useCallback, useRef, useState } from "react";
import DashboardButton from "./DashboardButton";
import DashboardInput from "./DashboardInput";
import {
  parseCsvContent,
  type ParsedTableResult,
} from "@/lib/dashboard/csvParser";
import { TYPE_BADGE, TYPE_ICON, TYPE_LABEL } from "@/lib/dashboard/demoData";
import type { DatabaseTable } from "@/lib/dashboard/types";
import { leerExcelComoCsv } from "@/lib/dashboard/excelReader";

const SAMPLE_CSV = `ID_Proveedor,Nombre_Proveedor,Categoría,Ciudad,Pedidos_Mes,Monto_Mensual,Activo
501,TechSupply SA,Electrónica,CDMX,18,145000.00,Sí
502,PeriféricosMX,Periféricos,Guadalajara,32,48900.00,Sí
503,OficinaPlus,Mobiliario,Monterrey,9,72400.00,Sí
504,Logística Norte,Envíos,Monterrey,45,31200.00,Sí
505,Papelería Express,Consumibles,Puebla,0,0.00,No`;

interface UploadViewProps {
  onUpload: (table: DatabaseTable) => void;
}

export default function UploadView({ onUpload }: UploadViewProps) {
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState<"idle" | "analyzing" | "done">("idle");
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState("");
  const [tableName, setTableName] = useState("");
  const [parsed, setParsed] = useState<ParsedTableResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isFallbackTemplate, setIsFallbackTemplate] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const runAnalysis = useCallback(
    (name: string, result: ParsedTableResult, fallback: boolean) => {
      setErrorMsg(null);
      setFileName(name);
      setTableName(name.replace(/\.[^.]+$/, "").replace(/[\s-]+/g, "_"));
      setParsed(result);
      setIsFallbackTemplate(fallback);
      setStage("analyzing");
      setProgress(0);

      const iv = setInterval(() => {
        setProgress((p) => {
          if (p >= 100) {
            clearInterval(iv);
            setStage("done");
            return 100;
          }
          return p + 25;
        });
      }, 120);
    },
    [],
  );

  const MAX_BYTES = 10 * 1024 * 1024;
  const MAX_FILAS = 5000;
  const MAX_COLUMNAS = 100;

  const handleFile = async (file: File) => {
    setErrorMsg(null);

    if (!file.name.match(/\.(xlsx|xls|csv|tsv)$/i)) {
      setErrorMsg(
        "Formato no soportado. Sube un archivo .csv, .tsv, .xlsx o .xls.",
      );
      return;
    }
    if (file.size === 0) {
      setErrorMsg("El archivo está vacío.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorMsg("El archivo pesa más de 10 MB.");
      return;
    }

    try {
      const esTexto = /\.(csv|tsv)$/i.test(file.name);
      const contenido = esTexto
        ? await file.text()
        : await leerExcelComoCsv(file);

      const result = parseCsvContent(contenido);
      if (!result) {
        setErrorMsg(
          "No pudimos leer columnas y filas válidas. Verifica que tenga encabezados en la primera fila y al menos un registro.",
        );
        return;
      }
      if (result.rows.length > MAX_FILAS) {
        setErrorMsg(
          `El archivo tiene ${result.rows.length} filas y el máximo es ${MAX_FILAS}.`,
        );
        return;
      }
      if (result.columns.length > MAX_COLUMNAS) {
        setErrorMsg(
          `El archivo tiene ${result.columns.length} columnas y el máximo es ${MAX_COLUMNAS}.`,
        );
        return;
      }

      runAnalysis(file.name, result, false);
    } catch (e) {
      setErrorMsg(
        e instanceof Error && e.message.startsWith("El archivo no tiene")
          ? e.message
          : "No pudimos leer el archivo. Revisa que no esté dañado ni protegido con contraseña.",
      );
    }
  };

  const handleLoadSample = () => {
    const result = parseCsvContent(SAMPLE_CSV);
    if (result) {
      runAnalysis("proveedores_2026.csv", result, false);
    }
  };

  const handleCreate = () => {
    if (!parsed) return;
    onUpload({
      id: `t${Date.now()}`,
      name: tableName.trim() || "Nueva_Tabla",
      fileName,
      uploadedAt: new Date().toISOString().split("T")[0],
      rowCount: parsed.rows.length,
      columns: parsed.columns,
      rows: parsed.rows,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 max-w-2xl bg-[#f5faf0]">
      <h1 className="text-2xl font-bold text-[#1e3d0e] mb-1">
        Subir archivo Excel o CSV
      </h1>
      <p className="text-[#5c7a45] text-sm mb-8">
        Soportamos .csv, .tsv, .xlsx y .xls. Analizamos automáticamente tus
        columnas, tipos de datos y registros.
      </p>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700"
        >
          {errorMsg}
        </div>
      )}

      {stage === "idle" && (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files[0];
              if (f) handleFile(f);
            }}
            onClick={() => fileRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all ${
              dragging
                ? "border-[#4a8c2a] bg-[#eef7e4]"
                : "border-[#c5e1a5] hover:border-[#4a8c2a] hover:bg-[#f5faf0]"
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,.tsv"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) handleFile(e.target.files[0]);
              }}
            />
            <div className="text-4xl mb-4">📊</div>
            <p className="text-[#1e3d0e] font-semibold">
              Arrastra tu archivo aquí
            </p>
            <p className="text-[#5c7a45] text-sm mt-1">
              o haz clic para seleccionar
            </p>
            <p className="text-[#8fad78] text-xs mt-3">
              .csv · .tsv · .xlsx · .xls — máx. 10 MB
            </p>
          </div>

          <div className="mt-4 flex justify-end">
            <DashboardButton variant="secondary" onClick={handleLoadSample}>
              ✨ Probar con CSV de proveedores
            </DashboardButton>
          </div>

          <div className="mt-6 bg-white border border-[#c5e1a5] rounded-xl p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8fad78] mb-3">
              ¿Cómo funciona?
            </p>
            {[
              {
                n: "1",
                t: "Sube tu CSV o Excel",
                d: "Cualquier hoja con encabezados en la primera fila.",
              },
              {
                n: "2",
                t: "La IA analiza",
                d: "Detecta tipos de datos (Texto, Número, Fecha, Sí/No) y valores.",
              },
              {
                n: "3",
                t: "Base de datos lista",
                d: "Visualiza, ordena, edita, exporta y consulta en lenguaje natural.",
              },
            ].map((s) => (
              <div key={s.n} className="flex items-start gap-3 mb-3 last:mb-0">
                <span className="w-5 h-5 rounded-full bg-[#eef7e4] border border-[#c5e1a5] text-[#4a8c2a] text-xs flex items-center justify-center font-bold flex-shrink-0 mt-0.5">
                  {s.n}
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#1e3d0e]">{s.t}</p>
                  <p className="text-xs text-[#5c7a45]">{s.d}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {stage === "analyzing" && (
        <div className="bg-white border border-[#c5e1a5] rounded-2xl p-8 text-center">
          <div className="text-4xl mb-4 animate-pulse">🔍</div>
          <p className="text-[#1e3d0e] font-semibold">{fileName}</p>
          <p className="text-[#5c7a45] text-sm mt-1 mb-6">
            Analizando estructura y tipos de datos…
          </p>
          <div className="w-full bg-[#eef7e4] rounded-full h-2 overflow-hidden">
            <div
              className="h-2 rounded-full bg-[#4a8c2a] transition-all duration-150"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
          <p className="text-xs text-[#8fad78] mt-2">
            {Math.min(Math.round(progress), 100)}%
          </p>
        </div>
      )}

      {stage === "done" && parsed && (
        <div className="bg-white border border-[#c5e1a5] rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-full bg-[#eef7e4] border border-[#c5e1a5] flex items-center justify-center text-[#4a8c2a] text-lg">
              ✓
            </div>
            <div>
              <p className="text-[#1e3d0e] font-semibold">
                Análisis completado ({parsed.rows.length} registros)
              </p>
              <p className="text-xs text-[#8fad78]">{fileName}</p>
            </div>
          </div>

          {isFallbackTemplate && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Para archivos binarios <code>.xlsx/.xls</code> en modo navegador
              se cargó una estructura de ejemplo editable. Si exportas tu hoja
              como <strong>.csv</strong>, leeremos tus filas reales
              automáticamente.
            </div>
          )}

          <div className="mb-4">
            <DashboardInput
              label="Nombre de la tabla"
              value={tableName}
              onChange={setTableName}
              placeholder="Mi_Inventario"
            />
          </div>

          <div className="bg-[#f5faf0] rounded-xl p-4 mb-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8fad78] mb-3">
              Columnas detectadas ({parsed.columns.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {parsed.columns.map((col) => (
                <span
                  key={col.name}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs ${TYPE_BADGE[col.type]}`}
                >
                  {TYPE_ICON[col.type]}{" "}
                  <span className="font-semibold">
                    {col.name.replace(/_/g, " ")}
                  </span>
                  <span className="opacity-60">· {TYPE_LABEL[col.type]}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <DashboardButton variant="primary" onClick={handleCreate}>
              Crear base de datos
            </DashboardButton>
            <DashboardButton
              variant="ghost"
              onClick={() => {
                setStage("idle");
                setParsed(null);
              }}
            >
              Cancelar
            </DashboardButton>
          </div>
        </div>
      )}
    </div>
  );
}
