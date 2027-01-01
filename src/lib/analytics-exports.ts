import { existsSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import JSZip from "jszip";

export type AnalyticsReportRows = Array<Array<string | number>>;

function safeSpreadsheetText(value: string) {
  const clean = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
  return /^[=+@\-\t\r]/.test(clean) ? `'${clean}` : clean;
}

function xml(value: string) {
  return safeSpreadsheetText(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function columnName(index: number) {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    const digit = (value - 1) % 26;
    result = String.fromCharCode(65 + digit) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

/** Create a small, dependency-light Office Open XML workbook. Every user/data string is inline text, never a formula. */
export async function analyticsXlsx(rows: AnalyticsReportRows, reportName: string, period: string, generatedAt: string) {
  const columns = Math.max(1, ...rows.map((row) => row.length));
  const lastColumn = columnName(columns - 1);
  const headerRow = 5;
  const lastRow = headerRow + Math.max(0, rows.length - 1);
  const metadata = ["Words by Simran", `${reportName} analytics report`, `Period: ${period}`, `Generated: ${generatedAt}`];
  const allRows: Array<{ cells: Array<string | number>; style?: number }> = [
    { cells: [metadata[0]], style: 1 },
    { cells: [metadata[1]], style: 2 },
    { cells: [metadata[2]] },
    { cells: [metadata[3]] },
    ...rows.map((cells, index) => ({ cells, ...(index === 0 ? { style: 3 } : {}) })),
  ];
  const sheetRows = allRows.map(({ cells, style }, rowIndex) => {
    const cellsXml = cells.map((value, colIndex) => {
      const ref = `${columnName(colIndex)}${rowIndex + 1}`;
      if (typeof value === "number" && Number.isFinite(value)) return `<c r="${ref}"${style ? ` s="${style}"` : ""}><v>${value}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ""}><is><t xml:space="preserve">${xml(String(value))}</t></is></c>`;
    }).join("");
    return `<row r="${rowIndex + 1}">${cellsXml}</row>`;
  }).join("");
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Analytics" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file("xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="11"/><name val="Aptos"/></font><font><b/><sz val="18"/><color rgb="FF4F3427"/><name val="Aptos Display"/></font><font><b/><sz val="13"/><color rgb="FF1F2937"/><name val="Aptos"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Aptos"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF60483B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="3" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  zip.file("xl/worksheets/sheet1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${Array.from({ length: columns }, (_, index) => `<col min="${index + 1}" max="${index + 1}" width="24" customWidth="1"/>`).join("")}</cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A5:${lastColumn}${lastRow}"/><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

export function analyticsPdfBreakdown(rows: AnalyticsReportRows) {
  const headings = rows[0] ?? [];
  const metricColumn = headings.findIndex((value) => /^(?:views|sessions|visitor records)$/i.test(String(value)));
  if (metricColumn < 1) return null;
  const items = rows.slice(1).filter((row) => !String(row[0] ?? "").startsWith("Period comparison"))
    .map((row) => ({ label: String(row[0] ?? "Unknown").replace(/[\r\n\t]+/g, " ").slice(0, 72), value: Number(row[metricColumn]) })).filter((row) => Number.isFinite(row.value) && row.value >= 0).sort((a, b) => b.value - a.value).slice(0, 10);
  return { metric: String(headings[metricColumn]).toLowerCase(), items };
}

function pdfFontFor(text: string) {
  const root = path.join(process.cwd(), "node_modules", "@fontsource");
  const choices: Array<{ pattern: RegExp; file: string }> = [
    { pattern: /\p{Script=Devanagari}/u, file: path.join(root, "noto-serif-devanagari/files/noto-serif-devanagari-devanagari-400-normal.woff2") },
    { pattern: /\p{Script=Gurmukhi}/u, file: path.join(root, "noto-sans-gurmukhi/files/noto-sans-gurmukhi-gurmukhi-400-normal.woff2") },
    { pattern: /\p{Script=Arabic}/u, file: path.join(root, "noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-400-normal.woff2") },
  ];
  return choices.find((choice) => choice.pattern.test(text) && existsSync(choice.file))?.file ?? "Helvetica";
}

export async function analyticsPdf(rows: AnalyticsReportRows, reportName: string, period: string, generatedAt: string): Promise<Uint8Array> {
  const document = new PDFDocument({ size: "A4", layout: "landscape", margin: 34, info: { Title: `${reportName} analytics report`, Author: "Words by Simran" } });
  const chunks: Buffer[] = [];
  const output = new Promise<Uint8Array>((resolve, reject) => {
    document.on("data", (chunk: Buffer | Uint8Array) => chunks.push(Buffer.from(chunk)));
    document.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    document.on("error", reject);
  });
  const margin = 34;
  const pageWidth = document.page.width - margin * 2;
  const drawBranding = () => {
    document.fillColor("#4f3427").font("Helvetica-Bold").fontSize(20).text("Words by Simran", margin, margin);
    document.fillColor("#1f2937").font("Helvetica-Bold").fontSize(13).text(`${reportName} analytics report`, margin, margin + 27);
    document.fillColor("#64748b").font("Helvetica").fontSize(8).text(`Period: ${period} · Generated ${generatedAt} · Aggregated consented analytics`, margin, margin + 47);
    document.y = margin + 66;
  };
  drawBranding();
  const headings = rows[0] ?? [];
  const breakdown = analyticsPdfBreakdown(rows);
  if (breakdown) {
    const chartRows = breakdown.items;
    document.fillColor("#1f2937").font("Helvetica-Bold").fontSize(10).text(`Top measured ${breakdown.metric} · top 10`, margin, document.y + 2);
    document.y += 19;
    const labelWidth = Math.min(205, pageWidth * 0.32);
    const countWidth = 46;
    const barX = margin + labelWidth;
    const barWidth = Math.max(80, pageWidth - labelWidth - countWidth - 8);
    const maximum = Math.max(1, ...chartRows.map((row) => row.value));
    if (chartRows.some((row) => row.value > 0)) {
      for (const row of chartRows) {
        const y = document.y + 1;
        document.fillColor("#334155").font(pdfFontFor(row.label)).fontSize(7).text(row.label, margin, y + 2, { width: labelWidth - 8, height: 13, lineBreak: false, ellipsis: true });
        document.fillColor("#e8dfd1").rect(barX, y, barWidth, 12).fill();
        if (row.value > 0) document.fillColor("#733d46").rect(barX, y, Math.max(2, barWidth * row.value / maximum), 12).fill();
        document.fillColor("#1f2937").font("Helvetica").fontSize(7).text(String(row.value), barX + barWidth + 5, y + 2, { width: countWidth - 5, height: 13, lineBreak: false });
        document.y = y + 18;
      }
    } else {
      document.fillColor("#64748b").font("Helvetica").fontSize(8).text("No measured activity in this period.", margin, document.y, { width: pageWidth });
      document.y += 17;
    }
    document.fillColor("#64748b").font("Helvetica").fontSize(7).text("Bars use recorded aggregate counts; they do not represent unique identities or unconsented visits.", margin, document.y + 2, { width: pageWidth });
    document.y += 18;
  }
  const columnWidth = pageWidth / Math.max(1, headings.length);
  const drawRow = (cells: Array<string | number>, header: boolean) => {
    const height = header ? 25 : 28;
    if (document.y + height > document.page.height - margin) { document.addPage(); drawBranding(); drawRow(headings, true); }
    const y = document.y;
    cells.forEach((value, index) => {
      const x = margin + index * columnWidth;
      if (header) document.rect(x, y, columnWidth, height).fill("#60483b");
      else if ((index % 2) === 0) document.rect(x, y, columnWidth, height).fill("#f8f5ef");
      document.fillColor(header ? "#ffffff" : "#1f2937").font(header ? "Helvetica-Bold" : pdfFontFor(String(value))).fontSize(header ? 8 : 7).text(String(value).replace(/[\r\n\t]+/g, " ").slice(0, 96), x + 4, y + 7, { width: Math.max(12, columnWidth - 8), height: height - 10, lineBreak: false, ellipsis: true });
      document.strokeColor("#e2e8f0").rect(x, y, columnWidth, height).stroke();
    });
    document.y = y + height;
  };
  drawRow(headings, true);
  for (const row of rows.slice(1, 5001)) drawRow(row, false);
  document.end();
  return output;
}
