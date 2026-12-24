import { strToU8, zipSync } from "fflate";

/** Ghi bảng dữ liệu ra CSV và Excel. Không đọc cơ sở dữ liệu để kiểm thử được. */

/** `date` nhận chuỗi YYYY-MM-DD. */
export type ExportColumn = { header: string; type: "text" | "number" | "money" | "date"; width?: number };
export type ExportTable = { name: string; columns: ExportColumn[]; rows: Array<Array<string | number | null>> };

/**
 * Chữ bắt đầu bằng các ký tự này bị Excel coi là công thức khi mở CSV,
 * nên người khác trong không gian có thể gài công thức vào tên khoản chi. Thêm dấu ' để thành chữ thường.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

export function toCsv(table: ExportTable) {
  const escape = (value: string) => /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
  const lines = [table.columns.map((column) => escape(column.header)), ...table.rows.map((row) => row.map((value) => {
    if (value === null) return "";
    if (typeof value === "number") return String(value);
    return escape(FORMULA_START.test(value) ? `'${value}` : value);
  }))];
  // BOM để Excel nhận đúng tiếng Việt.
  return `\uFEFF${lines.map((line) => line.join(",")).join("\r\n")}\r\n`;
}

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN_NAMESPACE = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELATIONSHIP_NAMESPACE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE_RELATIONSHIPS = "http://schemas.openxmlformats.org/package/2006/relationships";
/** Giới hạn số ký tự trong một ô của Excel. */
const MAX_CELL_LENGTH = 32_767;

/** Thứ tự khớp với `cellXfs` trong `STYLES`. */
const STYLE = { text: 0, header: 1, date: 2, money: 3, number: 4 };
const STYLES = `${XML_HEADER}<styleSheet xmlns="${MAIN_NAMESPACE}"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0"/><numFmt numFmtId="166" formatCode="General"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCEBE4"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function escapeXml(value: string) {
  return value
    .toWellFormed()
    // Ký tự điều khiển không hợp lệ trong XML làm Excel báo tệp hỏng.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function columnName(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : columnName(Math.floor(index / 26) - 1) + String.fromCharCode(65 + (index % 26));
}

/** Excel đếm ngày từ 30/12/1899. */
function toExcelDate(value: string) {
  return Date.parse(`${value}T00:00:00Z`) / 86_400_000 + 25_569;
}

function textCell(reference: string, value: string, style: number) {
  return `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value.slice(0, MAX_CELL_LENGTH))}</t></is></c>`;
}

function buildSheet(table: ExportTable, isFirst: boolean) {
  const lastColumn = columnName(table.columns.length - 1);
  const header = table.columns.map((column, index) => textCell(`${columnName(index)}1`, column.header, STYLE.header)).join("");
  const rows = table.rows.map((row, rowIndex) => {
    const cells = row.map((value, index) => {
      if (value === null || value === "") return "";
      const reference = `${columnName(index)}${rowIndex + 2}`;
      const type = table.columns[index].type;
      if (typeof value === "number") return `<c r="${reference}" s="${STYLE[type]}"><v>${value}</v></c>`;
      return type === "date"
        ? `<c r="${reference}" s="${STYLE.date}"><v>${toExcelDate(value)}</v></c>`
        : textCell(reference, value, STYLE.text);
    }).join("");
    return `<row r="${rowIndex + 2}">${cells}</row>`;
  }).join("");
  const widths = table.columns.map((column, index) => `<col min="${index + 1}" max="${index + 1}" width="${column.width ?? 16}" customWidth="1"/>`).join("");
  return `${XML_HEADER}<worksheet xmlns="${MAIN_NAMESPACE}"><sheetViews><sheetView ${isFirst ? 'tabSelected="1" ' : ""}workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData><row r="1">${header}</row>${rows}</sheetData><autoFilter ref="A1:${lastColumn}${table.rows.length + 1}"/></worksheet>`;
}

/** Tệp .xlsx là một gói ZIP chứa các tệp XML; mỗi bảng là một trang tính. */
export function toXlsx(tables: ExportTable[]) {
  const files: Record<string, string> = {
    "[Content_Types].xml": `${XML_HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tables.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${XML_HEADER}<Relationships xmlns="${PACKAGE_RELATIONSHIPS}"><Relationship Id="rId1" Type="${RELATIONSHIP_NAMESPACE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${XML_HEADER}<workbook xmlns="${MAIN_NAMESPACE}" xmlns:r="${RELATIONSHIP_NAMESPACE}"><sheets>${tables.map((table, index) => `<sheet name="${escapeXml(table.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${XML_HEADER}<Relationships xmlns="${PACKAGE_RELATIONSHIPS}">${tables.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${RELATIONSHIP_NAMESPACE}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join("")}<Relationship Id="rId${tables.length + 1}" Type="${RELATIONSHIP_NAMESPACE}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": STYLES,
  };
  tables.forEach((table, index) => { files[`xl/worksheets/sheet${index + 1}.xml`] = buildSheet(table, index === 0); });
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, content]) => [path, strToU8(content)])));
}
