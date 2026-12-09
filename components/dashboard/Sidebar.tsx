"use client";

import Link from "next/link";
import Logo from "@/components/ui/Logo";
import type {
  DashboardUser,
  DashboardViewId,
  DatabaseTable,
} from "@/lib/dashboard/types";

interface SidebarProps {
  current: DashboardViewId;
  onNav: (view: DashboardViewId) => void;
  user: DashboardUser;
  onLogout: () => void;
  tables: DatabaseTable[];
  activeTable: DatabaseTable | null;
  onSelectTable: (table: DatabaseTable) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: DashboardViewId;
  label: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "dashboard",
    label: "Inicio",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path
          d="M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "upload",
    label: "Subir Excel",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path
          d="M8 10V3m0 0L5 6m3-3l3 3M2 13h12"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "chat",
    label: "Chat IA",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path
          d="M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0zM5 10l1.5 3 1.5-2 1.5 2L11 10"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path
          d="M8 1.5A6.5 6.5 0 0 0 2.2 11.2L1.5 14.5l3.4-.7A6.5 6.5 0 1 0 8 1.5z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
];

export default function Sidebar({
  current,
  onNav,
  user,
  onLogout,
  tables,
  activeTable,
  onSelectTable,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleNavClick = (view: DashboardViewId) => {
    onNav(view);
    onCloseMobile();
  };

  const handleTableClick = (table: DatabaseTable) => {
    onSelectTable(table);
    onCloseMobile();
  };

  const content = (
    <aside className="w-56 flex-shrink-0 bg-white border-r border-[#c5e1a5] flex flex-col h-full">
      <div className="px-4 py-5 border-b border-[#c5e1a5] flex items-center justify-between gap-2">
        <Logo />
        <button
          type="button"
          onClick={onCloseMobile}
          className="md:hidden text-[#5c7a45] hover:text-[#1e3d0e] p-1 rounded-lg"
          aria-label="Cerrar menú"
        >
          ✕
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 flex flex-col gap-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNavClick(item.id)}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all w-full text-left cursor-pointer ${
              current === item.id
                ? "bg-[#eef7e4] text-[#1e3d0e] border border-[#c5e1a5] font-semibold"
                : "text-[#5c7a45] hover:text-[#1e3d0e] hover:bg-[#f5faf0]"
            }`}
          >
            {item.icon} {item.label}
          </button>
        ))}

        {tables.length > 0 && (
          <div className="mt-4">
            <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-[#8fad78] mb-2">
              Mis Bases de Datos
            </p>
            {tables.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTableClick(t)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium w-full text-left transition-all cursor-pointer ${
                  current === "database" && activeTable?.id === t.id
                    ? "bg-[#eef7e4] text-[#1e3d0e] font-semibold"
                    : "text-[#5c7a45] hover:text-[#1e3d0e] hover:bg-[#f5faf0]"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#4a8c2a] flex-shrink-0" />
                <span className="truncate">{t.name.replace(/_/g, " ")}</span>
              </button>
            ))}
          </div>
        )}
      </nav>

      <div className="px-3 py-4 border-t border-[#c5e1a5]">
        <div className="flex items-center gap-2 px-2 py-2 mb-2">
          <div className="w-8 h-8 rounded-full bg-[#c5e1a5] flex items-center justify-center text-[#1e3d0e] text-xs font-bold flex-shrink-0">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#1e3d0e] truncate">
              {user.name}
              {user.isAdmin && (
                <span className="ml-1.5 rounded-full border border-[#c5e1a5] bg-[#eef7e4] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#4a8c2a]">
                  Admin
                </span>
              )}
            </p>
            <p className="text-[10px] text-[#8fad78] truncate">{user.email}</p>
          </div>
        </div>

        {user.isDemo ? (
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4a8c2a] bg-[#eef7e4] hover:bg-[#dff0c8] border border-[#c5e1a5] w-full transition-all"
          >
            Iniciar sesión
          </Link>
        ) : (
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[#5c7a45] hover:text-red-600 hover:bg-red-50 w-full transition-all cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path
                d="M5 2H2v10h3M9 10l3-3-3-3M12 7H5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Cerrar sesión
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden md:block h-full">{content}</div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
