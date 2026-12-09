type Celda = string | number | boolean | Date | null | undefined;

function aTexto(c: Celda): string {
  if (c === null || c === undefined) return "";
  if (c instanceof Date) {
    if (Number.isNaN(c.getTime())) return "";
    const y = c.getFullYear();
    const m = String(c.getMonth() + 1).padStart(2, "0");
    const d = String(c.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof c === "boolean") return c ? "Sí" : "No";
  // Los saltos de línea dentro de una celda romperían el parser de CSV
  return String(c)
    .replace(/\s*[\r\n]+\s*/g, " ")
    .trim();
}

const escapar = (v: string) =>
  /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;

// Lee un .xlsx/.xls y lo devuelve como texto CSV (primera hoja con datos)
export async function leerExcelComoCsv(file: File): Promise<string> {
  const XLSX = await import("xlsx"); // se carga solo cuando se sube un Excel

  const libro = XLSX.read(await file.arrayBuffer(), {
    type: "array",
    cellDates: true,
  });

  for (const nombre of libro.SheetNames) {
    const hoja = libro.Sheets[nombre];
    if (!hoja) continue;

    const matriz = XLSX.utils.sheet_to_json<Celda[]>(hoja, {
      header: 1,
      raw: true,
      defval: "",
      blankrows: false,
    });

    // Se necesita al menos la fila de encabezados y un registro
    if (matriz.length >= 2) {
      return matriz
        .map((fila) => fila.map((c) => escapar(aTexto(c))).join(","))
        .join("\n");
    }
  }

  throw new Error("El archivo no tiene una hoja con encabezados y registros.");
}
