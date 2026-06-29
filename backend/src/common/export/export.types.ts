export interface ColumnDef<T> {
  header: string;
  key: string;
  width?: number;
  format?: (value: unknown, row: T, index: number) => string | number | Date | null | undefined;
}

export interface ExportConfig<T> {
  sheetName: string;
  filename: string;
  columns: ColumnDef<T>[];
  fetcher: (filters?: ExportFilters) => Promise<T[]>;
  headerStyle?: boolean;
  freezeFirstRow?: boolean;
}

export interface ExportFilters {
  search?: string;
  status?: string;
  [key: string]: unknown;
}

export interface ExportResult {
  buffer: Buffer;
  rowCount: number;
  filename: string;
}
