"use client";

import type { ReactNode } from "react";

interface DashboardInputProps {
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  icon?: ReactNode;
  required?: boolean;
}

export default function DashboardInput({
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  icon,
  required,
}: DashboardInputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold uppercase tracking-widest text-[#5c7a45]">
        {label}
      </label>
      <div className="relative">
        {icon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8fad78]">
            {icon}
          </div>
        )}
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          className={`w-full bg-white border border-[#c5e1a5] rounded-lg py-2.5 text-[#1e3d0e] placeholder-[#8fad78] text-sm focus:outline-none focus:border-[#4a8c2a] focus:ring-2 focus:ring-[#c5e1a5] transition-all ${
            icon ? "pl-9 pr-3" : "px-3"
          }`}
        />
      </div>
    </div>
  );
}
