export type DashboardViewId =
  | "dashboard"
  | "upload"
  | "database"
  | "chat"
  | "whatsapp";

export interface DashboardUser {
  name: string;
  email: string;
  company: string;
  isDemo?: boolean;
  isAdmin?: boolean;
}

export type ColumnType = "TEXT" | "NUMBER" | "DATE" | "BOOLEAN";

export interface Column {
  name: string;
  type: ColumnType;
  sample: string;
  nullable: boolean;
}

export interface DatabaseTable {
  id: string;
  name: string;
  fileName: string;
  uploadedAt: string;
  rowCount: number;
  columns: Column[];
  rows: Record<string, string>[];
  rowIds?: string[];
}

export interface ChatMessage {
  role: "user" | "bot";
  text: string;
  timestamp?: string;
}

export interface WhatsAppState {
  step: "connect" | "pending" | "connected";
  phone: string;
}
