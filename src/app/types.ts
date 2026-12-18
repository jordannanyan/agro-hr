export type User = { id: number; name: string; role: string; role_code: string };
export type Company = { id: number; name: string; code: string };

/** Definisi isian modul, dikirim server lewat GET /hr/meta. */
export type Field = {
  type: "text" | "date" | "int" | "money" | "enum" | "ref";
  label: string;
  required?: boolean;
  createOnly?: boolean;
  max?: number;
  min?: number;
  multiline?: boolean;
  options?: string[];
  table?: string;
  initial?: string | number;
};
export type ModuleAction = { label: string; from: string[]; to?: string; note?: "required" | "optional"; danger?: boolean; fields?: Record<string, Field> };
export type ModuleMeta = {
  label: string; fields: Record<string, Field>; files: boolean; status_field: string | null;
  editable: string[] | null; removable: boolean; actions: Record<string, ModuleAction>;
};
export type Meta = { entities: Company[]; attendance_statuses: string[]; resources: Record<string, ModuleMeta> };

/** Satu baris modul HR; kolomnya mengikuti definisi di server. */
export type Row = Record<string, any> & { id: number };
