import JSZip from "jszip";
import type { AnakCmsItem, SemesterHistoryRow } from "@/lib/data/cmsStore";
import {
  normalizeAgama,
  normalizeJenisKelamin,
  type JenisKelaminLabel,
  type RaporItem,
} from "@/lib/data/guruStore";
import { formatIsoDateLongNoDay } from "@/lib/utils/wibDate";

const KEPALA_PAUD_OFFICIAL_NAME = "Fitriyah Wulandari, S.Pd";

function buildKopSuratHtml(): string {
  return `<div style="text-align:center;border-bottom:2.5px solid #111827;padding-bottom:12px;margin-bottom:16px;">
    <div style="font-family:Georgia,serif;font-size:12px;font-weight:900;letter-spacing:0.02em;text-transform:uppercase;color:#0E0E0E;">BINA KELUARGA BALITA PENDIDIKAN ANAK USIA DINI</div>
    <div style="font-family:Georgia,serif;font-size:21px;font-weight:900;text-transform:uppercase;color:#0E0E0E;margin-top:2px;">BKB PAUD &ldquo;GEMBIRA RW. 06&rdquo;</div>
    <div style="font-size:12px;color:#111827;margin-top:4px;line-height:1.45;">
      Sekretariat : JL. Jati V Rt. 008 RW. 006<br />
      Kelurahan Sungai Bambu Kecamatan Tanjung Priok<br />
      Kota Administrasi Jakarta Utara 14330<br />
      <em style="font-family:Georgia,serif;">Email : paud.gembira06@gmail.com</em>
    </div>
  </div>`;
}

function buildHalamanBiodataHtml(params: {
  namaLengkap: string;
  namaPanggilan?: string;
  nisn: string;
  jenisKelamin: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  agama?: string;
  anakKe?: string;
  namaOrangTua?: string;
  pekerjaanAyah?: string;
  pekerjaanIbu?: string;
  alamat?: string;
}): string {
  const formattedDob = params.tanggalLahir
    ? formatIsoDateLongNoDay(params.tanggalLahir) || params.tanggalLahir
    : "";
  const ttl =
    params.tempatLahir && formattedDob
      ? `${params.tempatLahir}, ${formattedDob}`
      : formattedDob || params.tempatLahir || "-";

  const rowItem = (label: string, val: string, indent = false) => `
    <tr>
      <td style="padding:5px 0 5px ${indent ? "18px" : "0"};width:205px;vertical-align:top;color:#1E2235;">${escapeXml(label)}</td>
      <td style="padding:5px 6px;width:12px;vertical-align:top;">:</td>
      <td style="padding:5px 0;border-bottom:1px dotted #8E95A5;font-weight:600;color:#0E0E0E;">${escapeXml(val || "-")}</td>
    </tr>`;

  return `
  <section class="a4-sheet a4-break">
    <div>
      ${buildKopSuratHtml()}
      <h2 style="text-align:center;font-size:17.5px;letter-spacing:0.04em;text-transform:uppercase;margin:8px 0 10px;color:#0E0E0E;">KETERANGAN DIRI ANAK</h2>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13.5px;flex:1;">
      <tr><td colspan="3" style="padding:6px 0;font-weight:700;color:#1E2235;">Nama Anak Didik</td></tr>
      ${rowItem("a. Nama Lengkap", params.namaLengkap, true)}
      ${rowItem("b. Nama Panggilan", params.namaPanggilan || "-", true)}
      ${rowItem("NISN", params.nisn || "-")}
      ${rowItem("Jenis Kelamin", normalizeJenisKelamin(params.jenisKelamin))}
      ${rowItem("Tempat, Tanggal Lahir", ttl)}
      ${rowItem("Agama", params.agama || "Islam")}
      ${rowItem("Anak ke", params.anakKe || "-")}
      ${rowItem("Nama Orang Tua/Wali", params.namaOrangTua || "-")}
      <tr>
        <td style="padding:6px 0 4px;font-weight:700;color:#1E2235;">Pekerjaan Orang Tua/Wali</td>
        <td style="padding:6px 6px 4px;">:</td>
        <td style="border-bottom:1px dotted #9EA2AE;"></td>
      </tr>
      ${rowItem("a. Ayah", params.pekerjaanAyah || "-", true)}
      ${rowItem("b. Ibu", params.pekerjaanIbu || "-", true)}
      ${rowItem("Alamat Orang Tua/Wali", params.alamat || "-")}
    </table>
    <table style="width:100%;margin-top:18px;font-size:13px;">
      <tr>
        <td style="width:45%;vertical-align:bottom;padding-left:24px;">
          <div style="width:30mm;height:40mm;border:1.25px solid #1E2235;display:flex;align-items:center;justify-content:center;text-align:center;color:#8E95A5;font-size:11px;line-height:1.4;padding:8px;box-sizing:border-box;">
            Pas Foto<br />3 x 4 cm
          </div>
        </td>
        <td style="width:55%;vertical-align:bottom;text-align:center;">
          <div style="margin-bottom:6px;color:#1E2235;">Jakarta, ....................................</div>
          <div style="font-weight:700;margin-bottom:64px;color:#1E2235;">Kepala PAUD</div>
          <div style="font-weight:700;color:#1E2235;">(${escapeXml(KEPALA_PAUD_OFFICIAL_NAME)})</div>
        </td>
      </tr>
    </table>
  </section>`;
}

export interface AnakImportRow {
  nomorInduk: string;
  namaAnak: string;
  namaPanggilan?: string;
  kelas: string;
  jenisKelamin: JenisKelaminLabel;
  tempatLahir?: string;
  tanggalLahir: string;
  agama?: string;
  anakKe?: string;
  namaOrangTua: string;
  noTeleponOrtu: string;
  pekerjaanAyah?: string;
  pekerjaanIbu?: string;
  alamat: string;
}

const TEMPLATE_HEADERS = [
  "NISN",
  "Nama Lengkap Anak",
  "Nama Panggilan",
  "Kelas",
  "Jenis Kelamin",
  "Tempat Lahir",
  "Tanggal Lahir (YYYY-MM-DD)",
  "Agama",
  "Anak Ke",
  "Nama Orang Tua / Wali",
  "No. Telepon Orang Tua",
  "Pekerjaan Ayah",
  "Pekerjaan Ibu",
  "Alamat Lengkap Orang Tua",
];

const TEMPLATE_COLUMN_WIDTHS = [
  16, // NISN
  28, // Nama Lengkap Anak
  18, // Nama Panggilan
  13, // Kelas
  16, // Jenis Kelamin
  18, // Tempat Lahir
  26, // Tanggal Lahir (YYYY-MM-DD)
  18, // Agama
  12, // Anak Ke
  32, // Nama Orang Tua / Wali
  22, // No. Telepon Orang Tua
  22, // Pekerjaan Ayah
  22, // Pekerjaan Ibu
  52, // Alamat Lengkap Orang Tua
];

const TEMPLATE_CENTER_COLS = new Set([0, 3, 4, 6, 7, 8]);

export interface XlsxStyleOptions {
  colWidths?: number[];
  centerCols?: Set<number>;
  extraBlankRows?: number;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colLetter(idx: number): string {
  let n = idx + 1;
  let s = "";
  while (n > 0) {
    const mod = (n - 1) % 26;
    s = String.fromCharCode(65 + mod) + s;
    n = Math.floor((n - mod) / 26);
  }
  return s;
}

function buildXlsxStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font>
      <sz val="11"/>
      <color rgb="FF1E2235"/>
      <name val="Calibri"/>
    </font>
    <font>
      <b/>
      <sz val="11"/>
      <color rgb="FFFFFFFF"/>
      <name val="Calibri"/>
    </font>
    <font>
      <sz val="11"/>
      <color rgb="FF1E2235"/>
      <name val="Calibri"/>
    </font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill>
      <patternFill patternType="solid">
        <fgColor rgb="FF4E61F6"/>
        <bgColor indexed="64"/>
      </patternFill>
    </fill>
    <fill>
      <patternFill patternType="solid">
        <fgColor rgb="FFF4F6FD"/>
        <bgColor indexed="64"/>
      </patternFill>
    </fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD0D5E2"/></left>
      <right style="thin"><color rgb="FFD0D5E2"/></right>
      <top style="thin"><color rgb="FFD0D5E2"/></top>
      <bottom style="thin"><color rgb="FFD0D5E2"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <xf numFmtId="49" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <xf numFmtId="49" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <xf numFmtId="49" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <xf numFmtId="49" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;
}

export async function createXlsxBlob(
  rows: string[][],
  sheetName = "DataAnak",
  options?: XlsxStyleOptions
): Promise<Blob> {
  const zip = new JSZip();

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`
  );

  zip.folder("_rels")?.file(
    ".rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  zip.folder("xl")?.file(
    "workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`
  );

  zip.folder("xl")?.folder("_rels")?.file(
    "workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  zip.folder("xl")?.file("styles.xml", buildXlsxStylesXml());

  const colCount = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const computedWidths: number[] = Array.from({ length: colCount }, (_, cIdx) => {
    if (options?.colWidths?.[cIdx]) return options.colWidths[cIdx];
    let maxLen = 10;
    for (const r of rows) {
      const len = (r[cIdx] ?? "").length;
      if (len > maxLen) maxLen = len;
    }
    return Math.min(48, Math.max(13, maxLen + 5));
  });

  const colsXml =
    colCount > 0
      ? `<cols>${computedWidths
        .map(
          (w, idx) =>
            `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
        )
        .join("")}</cols>`
      : "";

  const centerCols = options?.centerCols;
  const paddedRows: string[][] = [
    ...rows,
    ...Array.from({ length: options?.extraBlankRows ?? 0 }, () =>
      Array.from({ length: colCount }, () => "")
    ),
  ];

  const sheetRowsXml = paddedRows
    .map((row, rIdx) => {
      const isHeader = rIdx === 0;
      const isEvenData = rIdx > 0 && rIdx % 2 === 0;
      const hasLongCell =
        !isHeader && row.some((v) => (v ?? "").length > 52);
      const rowHeight = isHeader ? 30 : hasLongCell ? 34 : 24;

      const cellsXml = Array.from({ length: colCount }, (_, cIdx) => {
        const val = row[cIdx] ?? "";
        const ref = `${colLetter(cIdx)}${rIdx + 1}`;
        const isCenter = Boolean(centerCols?.has(cIdx));
        const styleIdx = isHeader
          ? 1
          : isCenter
            ? isEvenData
              ? 5
              : 4
            : isEvenData
              ? 3
              : 2;

        if (!val) {
          return `<c r="${ref}" s="${styleIdx}"/>`;
        }
        return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`;
      }).join("");

      return `<row r="${rIdx + 1}" ht="${rowHeight}" customHeight="1">${cellsXml}</row>`;
    })
    .join("");

  const lastCol = colCount > 0 ? colLetter(colCount - 1) : "N";
  const lastRow = Math.max(paddedRows.length, 100);

  zip.folder("xl")?.folder("worksheets")?.file(
    "sheet1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView tabSelected="1" workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="24"/>
  ${colsXml}
  <sheetData>${sheetRowsXml}</sheetData>
  <ignoredErrors>
    <ignoredError sqref="A1:${lastCol}${lastRow}" numberStoredAsText="1"/>
  </ignoredErrors>
</worksheet>`
  );

  return zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function downloadAnakExcelTemplate(): Promise<void> {
  const sampleRows: string[][] = [
    TEMPLATE_HEADERS,
    [
      "0192837465",
      "Salsabilla Khalifa Faunie",
      "Salsa",
      "Kelas A",
      "Perempuan",
      "Jakarta",
      "2021-07-21",
      "Islam",
      "1",
      "Rendra Kurniawan / Retno Wulansari",
      "0812-3456-7890",
      "Karyawan Swasta",
      "Ibu Rumah Tangga",
      "Jl. Jati V D No. 1 RT 007/006, Kel. Sungai Bambu, Kec. Tanjung Priok, Jakarta Utara, DKI Jakarta",
    ],
    [
      "0192837466",
      "Fawaz Pratama",
      "Fawaz",
      "Kelas B",
      "Laki-Laki",
      "Jakarta",
      "2021-05-14",
      "Islam",
      "2",
      "Hendra Pratama / Mariyana",
      "0813-9876-5432",
      "Wiraswasta",
      "Ibu Rumah Tangga",
      "Jl. Jati V RT 008/006, Kel. Sungai Bambu, Kec. Tanjung Priok, Jakarta Utara, DKI Jakarta",
    ],
  ];

  const blob = await createXlsxBlob(sampleRows, "Template_Data_Anak", {
    colWidths: TEMPLATE_COLUMN_WIDTHS,
    centerCols: TEMPLATE_CENTER_COLS,
    extraBlankRows: 22,
  });
  triggerBrowserDownload(blob, "Template_Impor_Anak_PAUD_Gembira.xlsx");
}

function parseCsvText(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "").trim();
  if (!clean) return [];
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const delimiter = lines[0]?.includes(";") && !lines[0]?.includes(",") ? ";" : ",";

  return lines.map((line) => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  });
}

function colIndexFromRef(ref: string): number {
  const letters = ref.replace(/[0-9]/g, "").toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function excelSerialToIsoDate(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split("/");
    return `${y}-${m}-${d}`;
  }
  const num = Number(trimmed);
  if (!Number.isNaN(num) && num > 30000 && num < 60000) {
    const utcDays = Math.floor(num - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return d.toISOString().slice(0, 10);
  }
  return "2021-06-15";
}

async function parseXlsxFile(file: File): Promise<string[][]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new DOMParser();

  const sharedStrings: string[] = [];
  const sstFile = zip.file("xl/sharedStrings.xml");
  if (sstFile) {
    const sstXml = await sstFile.async("string");
    const sstDoc = parser.parseFromString(sstXml, "application/xml");
    const siNodes = Array.from(sstDoc.getElementsByTagName("si"));
    for (const si of siNodes) {
      const tNodes = Array.from(si.getElementsByTagName("t"));
      sharedStrings.push(tNodes.map((t) => t.textContent ?? "").join(""));
    }
  }

  const sheetFile =
    zip.file("xl/worksheets/sheet1.xml") ??
    Object.values(zip.files).find((f) => f.name.startsWith("xl/worksheets/sheet"));

  if (!sheetFile) return [];

  const sheetXml = await sheetFile.async("string");
  const sheetDoc = parser.parseFromString(sheetXml, "application/xml");
  const rowNodes = Array.from(sheetDoc.getElementsByTagName("row"));

  return rowNodes.map((rowNode) => {
    const cells: string[] = [];
    const cNodes = Array.from(rowNode.getElementsByTagName("c"));
    for (const c of cNodes) {
      const ref = c.getAttribute("r") ?? "A1";
      const colIdx = colIndexFromRef(ref);
      const type = c.getAttribute("t");
      let val = "";
      if (type === "s") {
        const vText = c.getElementsByTagName("v")[0]?.textContent ?? "";
        val = sharedStrings[Number(vText)] ?? "";
      } else if (type === "inlineStr") {
        val = Array.from(c.getElementsByTagName("t"))
          .map((t) => t.textContent ?? "")
          .join("");
      } else {
        val = c.getElementsByTagName("v")[0]?.textContent ?? "";
      }
      cells[colIdx] = val.trim();
    }
    return cells;
  });
}

export async function parseAnakSpreadsheet(file: File): Promise<AnakImportRow[]> {
  const nameLower = file.name.toLowerCase();
  let rawRows: string[][] = [];

  if (nameLower.endsWith(".csv")) {
    rawRows = parseCsvText(await file.text());
  } else if (nameLower.endsWith(".xlsx")) {
    rawRows = await parseXlsxFile(file);
  } else {
    throw new Error("Gunakan file berformat .xlsx atau .csv sesuai template.");
  }

  if (rawRows.length <= 1) {
    return [];
  }

  // Pemetaan berbasis nama kolom agar template 14 kolom baru maupun template lama tetap akurat
  const headerKeys = (rawRows[0] ?? []).map((h) =>
    (h ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "")
  );
  const findCol = (candidates: string[], fallbackIdx: number): number => {
    for (const c of candidates) {
      const idx = headerKeys.findIndex((h) => h === c || h.includes(c));
      if (idx >= 0) return idx;
    }
    return fallbackIdx;
  };

  const isLegacy8Col =
    headerKeys.length <= 8 && !headerKeys.some((h) => h.includes("panggilan") || h.includes("agama"));

  const colNisn = findCol(["nisn", "nomorinduk", "noinduk"], 0);
  const colNama = findCol(["namalengkapanak", "namaanak", "namalengkap"], 1);
  const colPanggilan = isLegacy8Col ? -1 : findCol(["namapanggilan", "panggilan"], 2);
  const colKelas = findCol(["kelas", "kelompok"], isLegacy8Col ? 2 : 3);
  const colJk = findCol(["jeniskelamin", "jk"], isLegacy8Col ? 3 : 4);
  const colTempatLahir = isLegacy8Col ? -1 : findCol(["tempatlahir"], 5);
  const colTglLahir = findCol(["tanggallahir", "tgllahir"], isLegacy8Col ? 4 : 6);
  const colAgama = isLegacy8Col ? -1 : findCol(["agama"], 7);
  const colAnakKe = isLegacy8Col ? -1 : findCol(["anakke"], 8);
  const colOrtu = findCol(["namaorangtua", "orangtua", "wali"], isLegacy8Col ? 5 : 9);
  const colHp = findCol(["noteleponorangtua", "telepon", "nohp", "hp"], isLegacy8Col ? 6 : 10);
  const colKerjaAyah = isLegacy8Col ? -1 : findCol(["pekerjaanayah"], 11);
  const colKerjaIbu = isLegacy8Col ? -1 : findCol(["pekerjaanibu"], 12);
  const colAlamat = findCol(["alamatlengkaporangtua", "alamat"], isLegacy8Col ? 7 : 13);

  const dataRows = rawRows.slice(1);
  const parsed: AnakImportRow[] = [];

  for (const r of dataRows) {
    const nomorInduk = (r[colNisn] ?? "").trim();
    const namaAnak = (r[colNama] ?? "").trim();
    if (!nomorInduk || !namaAnak) continue;

    const namaPanggilan = colPanggilan >= 0 ? (r[colPanggilan] ?? "").trim() : "";
    const kelasRaw = (r[colKelas] ?? "").trim() || "Kelas A";
    const jenisKelamin: JenisKelaminLabel = normalizeJenisKelamin(r[colJk]);
    const tempatLahir = colTempatLahir >= 0 ? (r[colTempatLahir] ?? "").trim() : "";
    const tanggalLahir = excelSerialToIsoDate(r[colTglLahir] ?? "2021-06-15");
    const agama = colAgama >= 0 && (r[colAgama] ?? "").trim() ? normalizeAgama(r[colAgama]) : "Islam";
    const anakKe = colAnakKe >= 0 ? (r[colAnakKe] ?? "").trim() : "";
    const namaOrangTua = (r[colOrtu] ?? "").trim() || "Orang Tua Siswa";
    const noTeleponOrtu = (r[colHp] ?? "").trim() || "-";
    const pekerjaanAyah = colKerjaAyah >= 0 ? (r[colKerjaAyah] ?? "").trim() : "";
    const pekerjaanIbu = colKerjaIbu >= 0 ? (r[colKerjaIbu] ?? "").trim() : "";
    const alamat = (r[colAlamat] ?? "").trim();

    parsed.push({
      nomorInduk,
      namaAnak,
      namaPanggilan,
      kelas: kelasRaw,
      jenisKelamin,
      tempatLahir,
      tanggalLahir,
      agama,
      anakKe,
      namaOrangTua,
      noTeleponOrtu,
      pekerjaanAyah,
      pekerjaanIbu,
      alamat,
    });
  }

  return parsed;
}

export async function downloadRaporKelasZip(
  anakList: AnakCmsItem[],
  raporList: RaporItem[],
  namaKelasLabel = "Semua_Kelas"
): Promise<void> {
  const zip = new JSZip();

  const summaryRows: string[][] = [
    [
      "NISN",
      "Nama_Lengkap_Anak",
      "Nama_Panggilan",
      "Kelas",
      "Jenis_Kelamin",
      "Tempat_Lahir",
      "Tanggal_Lahir",
      "Agama",
      "Anak_Ke",
      "Nama_Orang_Tua",
      "Pekerjaan_Ayah",
      "Pekerjaan_Ibu",
      "Alamat_Orang_Tua",
      "Status_Rapor",
    ],
    ...anakList.map((a) => [
      a.nomorInduk,
      a.namaAnak,
      a.namaPanggilan ?? "-",
      a.kelas,
      a.jenisKelamin,
      a.tempatLahir ?? "-",
      a.tanggalLahir,
      a.agama ?? "Islam",
      a.anakKe ?? "-",
      a.namaOrangTua,
      a.pekerjaanAyah ?? "-",
      a.pekerjaanIbu ?? "-",
      a.alamat ?? "-",
      a.statusRapor,
    ]),
  ];

  const rekapXlsx = await createXlsxBlob(summaryRows, "Rekap_Rapor");
  zip.file("00_Rekap_Data_Anak_dan_Status_Rapor.xlsx", rekapXlsx);

  const folder = zip.folder("Dokumen_Rapor_Siswa");
  for (const anak of anakList) {
    const rapor = raporList.find((r) => r.anakId === anak.id);
    const aspekHtml =
      rapor && rapor.detailAspek.length > 0
        ? rapor.detailAspek
          .map(
            (d) => `
      <div style="display:flex;flex-direction:column;justify-content:center;border-bottom:1px solid #E2E5EE;padding:6px 0;margin:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
          <span style="font-size:12.5px;font-weight:700;color:#1E2235;">${escapeXml(d.aspek)}</span>
          <span style="font-size:10.5px;font-weight:700;color:#1E2235;border:1px solid #1E2235;border-radius:4px;padding:1px 7px;">${escapeXml(d.capaian)}</span>
        </div>
        <div style="font-size:12px;color:#2F3443;line-height:1.45;">${escapeXml(d.narasi)}</div>
      </div>`
          )
          .join("")
        : `<p style="color:#6B7085;font-style:italic;">Narasi rapor belum disusun / masih draf (${anak.statusRapor}).</p>`;

    const htmlDoc = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Rapor Naratif - ${escapeXml(anak.namaAnak)}</title>
  <style>
    @page { size: A4 portrait; margin: 0mm; }
    html, body { font-family: Arial, sans-serif; margin: 0; padding: 0; color: #1E2235; background: #fff; }
    .a4-sheet { width: 210mm; height: 296mm; min-height: 296mm; max-height: 296mm; margin: 0 auto; padding: 11mm 15mm; box-sizing: border-box; background: #fff; border: 0; box-shadow: none; border-radius: 0; overflow: hidden; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; row-gap: 8px; }
    .a4-break { page-break-after: always; break-after: page; }
  </style>
</head>
<body>
  ${buildHalamanBiodataHtml({
      namaLengkap: anak.namaAnak,
      namaPanggilan: anak.namaPanggilan,
      nisn: anak.nomorInduk,
      jenisKelamin: anak.jenisKelamin,
      tempatLahir: anak.tempatLahir,
      tanggalLahir: anak.tanggalLahir,
      agama: anak.agama,
      anakKe: anak.anakKe,
      namaOrangTua: anak.namaOrangTua,
      pekerjaanAyah: anak.pekerjaanAyah,
      pekerjaanIbu: anak.pekerjaanIbu,
      alamat: anak.alamat,
    })}
  <section class="a4-sheet">
    <div>
      ${buildKopSuratHtml()}
      <div style="text-align:center;border-bottom:1px solid #E6E8EE;padding-bottom:8px;margin-bottom:10px;">
        <div style="font-size:10.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#4E61F6;">LAPORAN PERKEMBANGAN ANAK NARATIF</div>
        <h1 style="margin:2px 0 0;font-size:17px;color:#1E2235;">PAUD Gembira RW 06</h1>
        <p style="margin:2px 0 0;font-size:13px;font-weight:700;color:#1E2235;">Tahun Ajaran 2026/2027</p>
      </div>
      <table style="width:100%;margin-bottom:10px;font-size:12.5px;border-bottom:1px solid #E6E8EE;padding-bottom:8px;">
        <tr><td style="padding:2px 0;color:#6B7085;width:150px;">Nama Lengkap</td><td><strong>${escapeXml(anak.namaAnak)}</strong></td><td style="padding:2px 0;color:#6B7085;width:130px;">NISN</td><td><strong>${escapeXml(anak.nomorInduk)}</strong></td></tr>
        <tr><td style="padding:2px 0;color:#6B7085;">Semester</td><td><strong>Semester ${escapeXml(rapor?.semester ?? "1")}</strong></td><td style="padding:2px 0;color:#6B7085;">Kelompok / Kelas</td><td><strong>${escapeXml(anak.kelas)}</strong></td></tr>
      </table>
    </div>
    <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:4px 0;">
      <h2 style="font-size:13px;margin:0 0 6px;">Capaian Perkembangan Anak</h2>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
        ${aspekHtml}
      </div>
    </div>
    <table style="width:100%;margin-top:10px;border-top:1px solid #E6E8EE;padding-top:12px;text-align:center;font-size:12.5px;">
      <tr>
        <td style="width:50%;vertical-align:top;">
          <div style="font-weight:700;margin-bottom:48px;">Kepala PAUD</div>
          <div style="font-weight:700;">(${escapeXml(KEPALA_PAUD_OFFICIAL_NAME)})</div>
        </td>
        <td style="width:50%;vertical-align:top;">
          <div style="font-weight:700;margin-bottom:48px;">Guru Mengajar</div>
          <div>(....................................)</div>
        </td>
      </tr>
    </table>
  </section>
</body>
</html>`;

    const safeName = anak.namaAnak.replace(/[^a-zA-Z0-9_-]/g, "_");
    folder?.file(`Rapor_${anak.nomorInduk}_${safeName}.html`, htmlDoc);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  triggerBrowserDownload(
    zipBlob,
    `Arsip_Rapor_PAUD_Gembira_${namaKelasLabel.replace(/\s+/g, "_")}.zip`
  );
}

export async function downloadRiwayatSemesterExcel(
  rows: SemesterHistoryRow[],
  periodeLabel: string
): Promise<void> {
  const headers = [
    "Periode_Semester",
    "NISN",
    "Nama_Lengkap_Anak",
    "Jenis_Kelamin",
    "Tanggal_Lahir",
    "Kelas",
    "Guru_Mengajar",
    "Nama_Orang_Tua",
    "No_Telepon_Orang_Tua",
    "Status_Rapor",
    "Tanggal_Disetujui",
    "Jumlah_Kegiatan",
    "Jumlah_Observasi",
    "Jumlah_Karya",
    "Catatan_Kepala_PAUD",
    "Ringkasan_Narasi_Perkembangan",
  ];

  const dataRows = rows.map((r) => {
    const narasiRingkas =
      r.detailAspek.length > 0
        ? r.detailAspek
          .map((d) => `[${d.aspek} - ${d.capaian}] ${d.narasi}`)
          .join(" | ")
        : "-";

    return [
      `Semester ${r.semester} - ${r.tahunAjaran}`,
      r.nomorInduk,
      r.namaAnak,
      r.jenisKelamin,
      r.tanggalLahir,
      r.kelas,
      r.waliKelas,
      r.namaOrangTua,
      r.noTeleponOrtu,
      r.statusRapor,
      r.tanggalDisetujui || "-",
      String(r.kegiatanCount),
      String(r.observasiCount),
      String(r.karyaCount),
      r.catatanKepala || "-",
      narasiRingkas,
    ];
  });

  const safeSheet = `Riwayat_${periodeLabel}`
    .replace(/[^a-zA-Z0-9_]/g, "_")
    .slice(0, 31);
  const safeFile = `Riwayat_Data_Anak_Rapor_${periodeLabel.replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  )}.xlsx`;

  const blob = await createXlsxBlob([headers, ...dataRows], safeSheet);
  triggerBrowserDownload(blob, safeFile);
}

export async function downloadRiwayatSemesterZip(
  rows: SemesterHistoryRow[],
  periodeLabel: string
): Promise<void> {
  const zip = new JSZip();

  const summaryRows: string[][] = [
    [
      "Periode",
      "NISN",
      "Nama_Anak",
      "Kelas",
      "Guru_Mengajar",
      "Status_Rapor",
      "Tanggal_Disetujui",
      "Observasi",
      "Kegiatan",
    ],
    ...rows.map((r) => [
      `Semester ${r.semester} (${r.tahunAjaran})`,
      r.nomorInduk,
      r.namaAnak,
      r.kelas,
      r.waliKelas,
      r.statusRapor,
      r.tanggalDisetujui || "-",
      String(r.observasiCount),
      String(r.kegiatanCount),
    ]),
  ];

  const rekapXlsx = await createXlsxBlob(summaryRows, "Rekap_Riwayat");
  zip.file("00_Rekap_Riwayat_Semester.xlsx", rekapXlsx);

  const folder = zip.folder("Dokumen_Arsip_Rapor");
  for (const r of rows) {
    const aspekHtml =
      r.detailAspek.length > 0
        ? r.detailAspek
          .map(
            (d) => `
      <div style="display:flex;flex-direction:column;justify-content:center;border-bottom:1px solid #E2E5EE;padding:6px 0;margin:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
          <span style="font-size:12.5px;font-weight:700;color:#1E2235;">${escapeXml(d.aspek)}</span>
          <span style="font-size:10.5px;font-weight:700;color:#1E2235;border:1px solid #1E2235;border-radius:4px;padding:1px 7px;">${escapeXml(d.capaian)}</span>
        </div>
        <div style="font-size:12px;color:#2F3443;line-height:1.45;">${escapeXml(d.narasi)}</div>
      </div>`
          )
          .join("")
        : `<p style="color:#6B7085;font-style:italic;">Belum ada dokumen narasi akhir pada periode ini (${escapeXml(r.statusRapor)}).</p>`;

    const htmlDoc = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Arsip Rapor - ${escapeXml(r.namaAnak)}</title>
  <style>
    @page { size: A4 portrait; margin: 0mm; }
    html, body { font-family: Arial, sans-serif; margin: 0; padding: 0; color: #1E2235; background: #fff; }
    .a4-sheet { width: 210mm; height: 296mm; min-height: 296mm; max-height: 296mm; margin: 0 auto; padding: 11mm 15mm; box-sizing: border-box; background: #fff; border: 0; box-shadow: none; border-radius: 0; overflow: hidden; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; row-gap: 8px; }
    .a4-break { page-break-after: always; break-after: page; }
  </style>
</head>
<body>
  ${buildHalamanBiodataHtml({
      namaLengkap: r.namaAnak,
      namaPanggilan: r.namaPanggilan,
      nisn: r.nomorInduk,
      jenisKelamin: r.jenisKelamin,
      tempatLahir: r.tempatLahir,
      tanggalLahir: r.tanggalLahir,
      agama: r.agama,
      anakKe: r.anakKe,
      namaOrangTua: r.namaOrangTua,
      pekerjaanAyah: r.pekerjaanAyah,
      pekerjaanIbu: r.pekerjaanIbu,
      alamat: r.alamat,
    })}
  <section class="a4-sheet">
    <div>
      ${buildKopSuratHtml()}
      <div style="text-align:center;border-bottom:1px solid #E6E8EE;padding-bottom:8px;margin-bottom:10px;">
        <div style="font-size:10.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#4E61F6;">LAPORAN PERKEMBANGAN ANAK NARATIF</div>
        <h1 style="margin:2px 0 0;font-size:17px;color:#1E2235;">PAUD Gembira RW 06</h1>
        <p style="margin:2px 0 0;font-size:13px;font-weight:700;color:#1E2235;">Tahun Ajaran ${escapeXml(r.tahunAjaran)}</p>
      </div>
      <table style="width:100%;margin-bottom:10px;font-size:12.5px;border-bottom:1px solid #E6E8EE;padding-bottom:8px;">
        <tr><td style="padding:2px 0;color:#6B7085;width:150px;">Nama Lengkap</td><td><strong>${escapeXml(r.namaAnak)}</strong></td><td style="padding:2px 0;color:#6B7085;width:130px;">NISN</td><td><strong>${escapeXml(r.nomorInduk)}</strong></td></tr>
        <tr><td style="padding:2px 0;color:#6B7085;">Semester</td><td><strong>Semester ${escapeXml(r.semester)}</strong></td><td style="padding:2px 0;color:#6B7085;">Kelompok / Kelas</td><td><strong>${escapeXml(r.kelas)}</strong></td></tr>
      </table>
    </div>
    <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:4px 0;">
      <h2 style="font-size:13px;margin:0 0 6px;">Capaian Perkembangan Anak</h2>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
        ${aspekHtml}
      </div>
    </div>
    <table style="width:100%;margin-top:10px;border-top:1px solid #E6E8EE;padding-top:12px;text-align:center;font-size:12.5px;">
      <tr>
        <td style="width:50%;vertical-align:top;">
          <div style="font-weight:700;margin-bottom:48px;">Kepala PAUD</div>
          <div style="font-weight:700;">(${escapeXml(KEPALA_PAUD_OFFICIAL_NAME)})</div>
        </td>
        <td style="width:50%;vertical-align:top;">
          <div style="font-weight:700;margin-bottom:48px;">Guru Mengajar</div>
          <div>(....................................)</div>
        </td>
      </tr>
    </table>
  </section>
</body>
</html>`;

    const safeName = r.namaAnak.replace(/[^a-zA-Z0-9_-]/g, "_");
    folder?.file(`Arsip_Rapor_${r.nomorInduk}_${safeName}.html`, htmlDoc);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  triggerBrowserDownload(
    zipBlob,
    `Arsip_Rapor_${periodeLabel.replace(/[^a-zA-Z0-9_-]/g, "_")}.zip`
  );
}
