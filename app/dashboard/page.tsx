import type { Metadata } from "next";
import DashboardShell from "@/components/dashboard/DashboardShell";

export const metadata: Metadata = {
  title: "Dashboard | DATAI",
  description:
    "Administra tus bases de datos, sube archivos Excel/CSV y consulta tu negocio con IA y WhatsApp.",
};

export default function DashboardPage() {
  return <DashboardShell />;
}
