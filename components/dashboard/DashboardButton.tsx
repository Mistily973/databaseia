"use client";

import type { ReactNode } from "react";

interface DashboardButtonProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  title?: string;
}

const VARIANT_CLASSES: Record<
  NonNullable<DashboardButtonProps["variant"]>,
  string
> = {
  primary:
    "bg-[#4a8c2a] hover:bg-[#3a7020] text-white shadow-sm shadow-green-900/20",
  secondary:
    "bg-[#eef7e4] hover:bg-[#dff0c8] text-[#1e3d0e] border border-[#c5e1a5]",
  outline:
    "bg-white hover:bg-[#f5faf0] text-[#4a8c2a] border-2 border-[#4a8c2a]",
  ghost: "text-[#5c7a45] hover:text-[#1e3d0e] hover:bg-[#eef7e4]",
  danger: "bg-red-50 hover:bg-red-100 text-red-600 border border-red-200",
};

export default function DashboardButton({
  children,
  onClick,
  variant = "primary",
  className = "",
  disabled = false,
  type = "button",
  title,
}: DashboardButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
