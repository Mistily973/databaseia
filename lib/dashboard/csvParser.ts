import type { Column, ColumnType } from "./types";

const BOOLEAN_VALUES = new Set([
  "sí",
  "si",
  "no",
  "true",
  "false",
  "activo",
  "inactivo",
]);

function detectDelimiter(headerLine: string): string {
  const candidates = [",", ";", "\t"];
  let best = ",";
  let bestCount = 0;
  for (const delim of candidates) {
    const count = headerLine.split(delim).length - 1;
    if (count > bestCount) {
      best = delim;
      bestCount = count;
    }
  }
  return best;
}

function parseLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function inferColumnType(values: string[]): ColumnType {
  const nonEmpty = values.filter((v) => v !== "" && v !== "—");
  if (nonEmpty.length === 0) return "TEXT";

  const isAllBoolean = nonEmpty.every((v) =>
    BOOLEAN_VALUES.has(v.toLowerCase()),
  );
  if (isAllBoolean) return "BOOLEAN";

  const isAllNumber = nonEmpty.every((v) => {
    const cleaned = v.replace(/[$,\s]/g, "");
    return cleaned !== "" && !Number.isNaN(Number(cleaned));
  });
  if (isAllNumber) return "NUMBER";

  const isAllDate = nonEmpty.every(
    (v) =>
      /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(v) ||
      /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(v),
  );
  if (isAllDate) return "DATE";

  return "TEXT";
}

export interface ParsedTableResult {
  columns: Column[];
  rows: Record<string, string>[];
}

export function parseCsvContent(content: string): ParsedTableResult | null {
  const lines = content
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) return null;

  const delimiter = detectDelimiter(lines[0]);
  const rawHeaders = parseLine(lines[0], delimiter);
  const usados = new Map<string, number>();
  const headers = rawHeaders.map((h, idx) => {
    const clean = h
      .replace(/\s+/g, "_")
      .replace(/[^a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ]/g, "");
    const base = clean || `Columna_${idx + 1}`;
    const veces = (usados.get(base) ?? 0) + 1;
    usados.set(base, veces);
    return veces === 1 ? base : `${base}_${veces}`; // Nombre, Nombre_2, ...
  });

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = parseLine(lines[i], delimiter);
    if (cells.every((c) => c === "")) continue;
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cells[idx] ?? "";
    });
    rows.push(row);
  }

  if (rows.length === 0) return null;

  const columns: Column[] = headers.map((name) => {
    const values = rows.map((r) => r[name] ?? "");
    const nullable = values.some((v) => v === "" || v === "—");
    const sample = values.find((v) => v !== "" && v !== "—") ?? "—";
    return {
      name,
      type: inferColumnType(values),
      sample,
      nullable,
    };
  });

  return { columns, rows };
}

export function rowsToCsv(table: {
  columns: Column[];
  rows: Record<string, string>[];
}): string {
  const escape = (val: string) => {
    if (val.includes(",") || val.includes('"') || val.includes("\n")) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };
  const header = table.columns.map((c) => escape(c.name)).join(",");
  const body = table.rows.map((row) =>
    table.columns.map((c) => escape(row[c.name] ?? "")).join(","),
  );
  return [header, ...body].join("\n");
}
