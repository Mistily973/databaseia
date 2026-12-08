import type { Column, DatabaseTable } from "./types";

function parseNumeric(val: string | undefined): number {
  if (!val) return Number.NaN;
  const cleaned = val.replace(/[$,\s]/g, "");
  return Number(cleaned);
}

function formatMoney(n: number): string {
  return `$${n.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} MXN`;
}

function findColumnByKeywords(
  columns: Column[],
  keywords: string[],
  preferredType?: Column["type"],
): Column | undefined {
  const byType = preferredType
    ? columns.filter((c) => c.type === preferredType)
    : columns;
  return (
    byType.find((c) =>
      keywords.some((k) => c.name.toLowerCase().includes(k)),
    ) ??
    columns.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k)))
  );
}

export function getSuggestedQuestions(table?: DatabaseTable | null): string[] {
  if (!table) {
    return [
      "¿Cuántos registros hay?",
      "Dame un resumen general",
    ];
  }

  const nameLower = table.name.toLowerCase();
  if (nameLower.includes("inventario") || nameLower.includes("producto")) {
    return [
      "¿Cuántos productos hay en stock?",
      "¿Cuál es el producto más caro?",
      "¿Cuánto vale el inventario total?",
      "¿Qué productos están agotados?",
    ];
  }

  if (nameLower.includes("venta")) {
    return [
      "¿Cuál es el total de ventas?",
      "¿Cuántas ventas hay registradas?",
      "¿Cuál fue la venta más alta?",
      "Resumen por vendedor",
    ];
  }

  const numCol = table.columns.find((c) => c.type === "NUMBER" && !c.name.toLowerCase().includes("id"));
  const textCol = table.columns.find((c) => c.type === "TEXT");

  const suggestions = [
    `¿Cuántos registros hay en ${table.name.replace(/_/g, " ")}?`,
    "Dame un resumen general",
  ];
  if (numCol) {
    suggestions.push(`¿Cuál es el mayor valor de ${numCol.name.replace(/_/g, " ")}?`);
    suggestions.push(`Suma total de ${numCol.name.replace(/_/g, " ")}`);
  }
  if (textCol) {
    suggestions.push(`Agrupar por ${textCol.name.replace(/_/g, " ")}`);
  }
  return suggestions.slice(0, 4);
}

export function queryTableNaturalLanguage(
  question: string,
  table?: DatabaseTable | null,
): string {
  if (!table) {
    return "No hay ninguna base de datos seleccionada. Sube un archivo Excel/CSV o selecciona una tabla para consultar.";
  }

  const q = question.toLowerCase().trim();
  const rows = table.rows;
  const cols = table.columns;
  const labelCol =
    findColumnByKeywords(cols, ["nombre", "producto", "cliente", "titulo"], "TEXT") ??
    cols.find((c) => c.type === "TEXT") ??
    cols[0];

  const stockCol = findColumnByKeywords(cols, ["stock", "existencia", "cantidad"], "NUMBER");
  const priceCol = findColumnByKeywords(
    cols,
    ["precio", "total", "valor", "monto", "costo"],
    "NUMBER",
  );
  const categoryCol = findColumnByKeywords(
    cols,
    ["categor", "vendedor", "proveedor", "tipo", "estado"],
    "TEXT",
  );

  // 1. Out of stock / zero / inactive
  if (
    q.includes("agotad") ||
    q.includes("sin stock") ||
    q.includes("en cero") ||
    q.includes("inactiv")
  ) {
    const outRows = rows.filter((r) => {
      const stockVal = stockCol ? parseNumeric(r[stockCol.name]) : Number.NaN;
      const activeVal = (r["Activo"] ?? "").toLowerCase();
      return stockVal === 0 || activeVal === "no" || activeVal === "false";
    });
    if (outRows.length === 0) {
      return `¡Buenas noticias! No hay registros agotados o inactivos en *${table.name.replace(/_/g, " ")}*.`;
    }
    const list = outRows
      .slice(0, 6)
      .map((r) => `• *${r[labelCol.name] ?? "Registro"}*`)
      .join("\n");
    return `Encontré *${outRows.length}* registro(s) sin stock o inactivos:\n${list}`;
  }

  // 2. Total inventory value / sum
  if (
    q.includes("vale") ||
    q.includes("total") ||
    q.includes("suma") ||
    q.includes("ingresos")
  ) {
    if (stockCol && priceCol && priceCol.name !== stockCol.name && q.includes("inventario")) {
      const totalVal = rows.reduce((acc, r) => {
        const s = parseNumeric(r[stockCol.name]);
        const p = parseNumeric(r[priceCol.name]);
        if (!Number.isNaN(s) && !Number.isNaN(p)) return acc + s * p;
        return acc;
      }, 0);
      return `El valor total calculado (${stockCol.name} × ${priceCol.name}) en *${table.name.replace(/_/g, " ")}* es de *${formatMoney(totalVal)}* considerando ${rows.length} registros.`;
    }

    const targetNumCol =
      cols.find((c) => c.type === "NUMBER" && q.includes(c.name.toLowerCase().replace(/_/g, " "))) ??
      priceCol ??
      stockCol ??
      cols.find((c) => c.type === "NUMBER" && !c.name.toLowerCase().includes("id"));

    if (targetNumCol) {
      const sum = rows.reduce((acc, r) => {
        const n = parseNumeric(r[targetNumCol.name]);
        return Number.isNaN(n) ? acc : acc + n;
      }, 0);
      const isMoney = /precio|total|valor|monto|costo/i.test(targetNumCol.name);
      return `La suma total de *${targetNumCol.name.replace(/_/g, " ")}* es *${
        isMoney ? formatMoney(sum) : sum.toLocaleString("es-MX")
      }* (sobre ${rows.length} registros).`;
    }
  }

  // 3. Max / most expensive / highest
  if (
    q.includes("caro") ||
    q.includes("mayor") ||
    q.includes("más alt") ||
    q.includes("mas alt") ||
    q.includes("máxim") ||
    q.includes("maxim")
  ) {
    const targetNumCol =
      cols.find((c) => c.type === "NUMBER" && q.includes(c.name.toLowerCase().replace(/_/g, " "))) ??
      priceCol ??
      stockCol ??
      cols.find((c) => c.type === "NUMBER" && !c.name.toLowerCase().includes("id"));

    if (targetNumCol) {
      let bestRow: Record<string, string> | null = null;
      let bestVal = -Infinity;
      for (const r of rows) {
        const n = parseNumeric(r[targetNumCol.name]);
        if (!Number.isNaN(n) && n > bestVal) {
          bestVal = n;
          bestRow = r;
        }
      }
      if (bestRow) {
        const isMoney = /precio|total|valor|monto|costo/i.test(targetNumCol.name);
        return `El valor más alto en *${targetNumCol.name.replace(/_/g, " ")}* corresponde a *${
          bestRow[labelCol.name] ?? "Registro"
        }* con *${isMoney ? formatMoney(bestVal) : bestVal.toLocaleString("es-MX")}*.`;
      }
    }
  }

  // 4. Min / cheapest / lowest
  if (
    q.includes("barat") ||
    q.includes("menor") ||
    q.includes("más baj") ||
    q.includes("mas baj") ||
    q.includes("mínim") ||
    q.includes("minim")
  ) {
    const targetNumCol =
      cols.find((c) => c.type === "NUMBER" && q.includes(c.name.toLowerCase().replace(/_/g, " "))) ??
      priceCol ??
      stockCol ??
      cols.find((c) => c.type === "NUMBER" && !c.name.toLowerCase().includes("id"));

    if (targetNumCol) {
      let bestRow: Record<string, string> | null = null;
      let bestVal = Infinity;
      for (const r of rows) {
        const n = parseNumeric(r[targetNumCol.name]);
        if (!Number.isNaN(n) && n < bestVal) {
          bestVal = n;
          bestRow = r;
        }
      }
      if (bestRow) {
        const isMoney = /precio|total|valor|monto|costo/i.test(targetNumCol.name);
        return `El valor más bajo en *${targetNumCol.name.replace(/_/g, " ")}* corresponde a *${
          bestRow[labelCol.name] ?? "Registro"
        }* con *${isMoney ? formatMoney(bestVal) : bestVal.toLocaleString("es-MX")}*.`;
      }
    }
  }

  // 5. Group by / breakdown
  if (
    q.includes("por ") ||
    q.includes("agrupa") ||
    q.includes("categor") ||
    q.includes("vendedor") ||
    q.includes("resumen")
  ) {
    const groupCol =
      cols.find((c) => c.type === "TEXT" && q.includes(c.name.toLowerCase().replace(/_/g, " "))) ??
      categoryCol;

    if (groupCol) {
      const counts: Record<string, number> = {};
      for (const r of rows) {
        const key = r[groupCol.name] || "Sin especificar";
        counts[key] = (counts[key] ?? 0) + 1;
      }
      const lines = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k, v]) => `• *${k}*: ${v} registro${v === 1 ? "" : "s"}`)
        .join("\n");
      return `Resumen de *${table.name.replace(/_/g, " ")}* agrupado por *${groupCol.name.replace(/_/g, " ")}*:\n${lines}`;
    }
  }

  // 6. Count / how many
  if (q.includes("cuánt") || q.includes("cuant") || q.includes("stock")) {
    if (stockCol && q.includes("stock")) {
      const totalUnits = rows.reduce((acc, r) => {
        const n = parseNumeric(r[stockCol.name]);
        return Number.isNaN(n) ? acc : acc + n;
      }, 0);
      const zeroCount = rows.filter((r) => parseNumeric(r[stockCol.name]) === 0).length;
      return `Tienes *${rows.length} productos* registrados en *${table.name.replace(
        /_/g,
        " ",
      )}*, sumando *${totalUnits.toLocaleString("es-MX")} unidades* en stock.${
        zeroCount > 0 ? ` Además, *${zeroCount}* tienen stock en cero.` : ""
      }`;
    }
    return `La tabla *${table.name.replace(/_/g, " ")}* tiene actualmente *${rows.length} registros* y *${cols.length} columnas*.`;
  }

  // 7. Keyword search inside rows
  const words = q
    .replace(/[¿?¡!.,]/g, "")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !["que", "los", "las", "del", "con", "por", "para", "como", "cual", "dame"].includes(w));

  if (words.length > 0) {
    const matches = rows.filter((r) =>
      Object.values(r).some((val) =>
        words.some((w) => val.toLowerCase().includes(w)),
      ),
    );
    if (matches.length > 0) {
      const preview = matches
        .slice(0, 4)
        .map((r) => {
          const summary = cols
            .slice(0, 4)
            .map((c) => `${c.name.replace(/_/g, " ")}: ${r[c.name] || "—"}`)
            .join(" · ");
          return `• ${summary}`;
        })
        .join("\n");
      return `Encontré *${matches.length}* coincidencia(s) en *${table.name.replace(/_/g, " ")}*:\n${preview}`;
    }
  }

  return `La tabla *${table.name.replace(/_/g, " ")}* tiene *${rows.length} registros* y ${
    cols.length
  } columnas (${cols
    .slice(0, 4)
    .map((c) => c.name.replace(/_/g, " "))
    .join(", ")}${cols.length > 4 ? "…" : ""}). Puedes preguntarme por totales, máximos, mínimos, agotados o buscar cualquier dato.`;
}
