"use client";

import type { Column } from "@/lib/dashboard/types";
import {
  TYPE_BADGE,
  TYPE_DESC,
  TYPE_ICON,
  TYPE_ICON_BG,
  TYPE_LABEL,
} from "@/lib/dashboard/demoData";

export default function ColumnCard({ col }: { col: Column }) {
  return (
    <div className="bg-white border border-[#c5e1a5] rounded-xl p-4 flex flex-col gap-2 hover:border-[#a8d080] hover:shadow-sm transition-all">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0 ${TYPE_ICON_BG[col.type]}`}
          >
            {TYPE_ICON[col.type]}
          </div>
          <span className="font-semibold text-[#1e3d0e] text-sm truncate">
            {col.name.replace(/_/g, " ")}
          </span>
        </div>
        <span
          className={`flex-shrink-0 text-xs px-2 py-0.5 rounded-full border ${TYPE_BADGE[col.type]}`}
        >
          {TYPE_LABEL[col.type]}
        </span>
      </div>
      <p className="text-xs text-[#5c7a45]">{TYPE_DESC[col.type]}</p>
      <div className="mt-1 bg-[#f5faf0] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
        <span className="text-[10px] text-[#8fad78] uppercase tracking-widest">
          Ejemplo
        </span>
        <span className="text-sm text-[#1e3d0e] font-medium truncate">
          {col.sample}
        </span>
      </div>
      {!col.nullable && (
        <p className="text-[10px] text-[#4a8c2a]">✓ Siempre tiene valor</p>
      )}
    </div>
  );
}
