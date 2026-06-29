import ExcelJS from 'exceljs';
import type { ExportConfig, ExportFilters, ExportResult } from './export.types';

function getNestedValue(obj: Record<string, unknown>, key: string): unknown {
  return key.split('.').reduce<unknown>((curr, part) => {
    if (curr != null && typeof curr === 'object') {
      return (curr as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

export async function buildExcel<T>(
  config: ExportConfig<T>,
  filters?: ExportFilters,
): Promise<ExportResult> {
  const rows = await config.fetcher(filters);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(config.sheetName);

  // Set column widths (no header here — we'll add it manually)
  sheet.columns = config.columns.map((col) => ({ width: col.width ?? 20 }));

  // Add header row
  const headerRow = sheet.addRow(config.columns.map((col) => col.header));

  if (config.headerStyle !== false) {
    headerRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE8E8E8' },
      };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFBDBDBD' } },
      };
    });
  }

  if (config.freezeFirstRow !== false) {
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
  }

  // Add data rows
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const values = config.columns.map((col) => {
      if (col.key === '__index') {
        return col.format ? col.format(i, row, i) : i + 1;
      }
      const raw = getNestedValue(row as unknown as Record<string, unknown>, col.key);
      return col.format ? col.format(raw, row, i) : (raw ?? '');
    });
    sheet.addRow(values);
  }

  const raw = await workbook.xlsx.writeBuffer();
  const buffer = Buffer.from(raw);
  return { buffer, rowCount: rows.length, filename: config.filename };
}
