import JSZip from "jszip";
import type { AnakCmsItem, SemesterHistoryRow } from "@/lib/data/cmsStore";
import {
  normalizeJenisKelamin,
  type JenisKelaminLabel,
  type RaporItem,
} from "@/lib/data/guruStore";

export interface AnakImportRow {
  nomorInduk: string;
  namaAnak: string;
  kelas: string;
  jenisKelamin: JenisKelaminLabel;
  tanggalLahir: string;
  namaOrangTua: string;
  noTeleponOrtu: string;
  alamat: string;
}

const TEMPLATE_HEADERS = [
  "Nomor_Induk",
  "Nama_Lengkap_Anak",
  "Kelas",
  "Jenis_Kelamin",
  "Tanggal_Lahir",
  "Nama_Orang_Tua",
  "No_Telepon_Orang_Tua",
  "Alamat",
];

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

export async function createXlsxBlob(rows: string[][], sheetName = "DataAnak"): Promise<Blob> {
  const zip = new JSZip();

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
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
</Relationships>`
  );

  const sheetRowsXml = rows
    .map((row, rIdx) => {
      const cellsXml = row
        .map((val, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(val ?? "")}</t></is></c>`;
        })
        .join("");
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join("");

  zip.folder("xl")?.folder("worksheets")?.file(
    "sheet1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRowsXml}</sheetData>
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
      "2026001",
      "Fawaz Pratama",
      "Kelas A",
      "Laki-Laki",
      "2021-05-14",
      "Ibu Mariyana",
      "0812-3456-7890",
      "RW 06 RT 02",
    ],
    [
      "2026002",
      "Zahra Aulia",
      "Kelas B",
      "Perempuan",
      "2021-08-20",
      "Bapak Hendra",
      "0813-9876-5432",
      "RW 06 RT 04",
    ],
  ];

  const blob = await createXlsxBlob(sampleRows, "Template_Data_Anak");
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

  const dataRows = rawRows.slice(1);
  const parsed: AnakImportRow[] = [];

  for (const r of dataRows) {
    const nomorInduk = (r[0] ?? "").trim();
    const namaAnak = (r[1] ?? "").trim();
    if (!nomorInduk || !namaAnak) continue;

    const kelasRaw = (r[2] ?? "").trim() || "Kelas A";
    const jenisKelamin: JenisKelaminLabel = normalizeJenisKelamin(r[3]);
    const tanggalLahir = excelSerialToIsoDate(r[4] ?? "2021-06-15");
    const namaOrangTua = (r[5] ?? "").trim() || "Orang Tua Siswa";
    const noTeleponOrtu = (r[6] ?? "").trim() || "-";
    const alamat = (r[7] ?? "").trim();

    parsed.push({
      nomorInduk,
      namaAnak,
      kelas: kelasRaw,
      jenisKelamin,
      tanggalLahir,
      namaOrangTua,
      noTeleponOrtu,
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
      "Nomor_Induk",
      "Nama_Anak",
      "Kelas",
      "Jenis_Kelamin",
      "Tanggal_Lahir",
      "Nama_Orang_Tua",
      "Status_Rapor",
    ],
    ...anakList.map((a) => [
      a.nomorInduk,
      a.namaAnak,
      a.kelas,
      a.jenisKelamin,
      a.tanggalLahir,
      a.namaOrangTua,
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
      <div style="border:1px solid #E6E8EE;border-radius:10px;padding:14px;margin-bottom:12px;">
        <div style="font-weight:700;color:#1E2235;margin-bottom:4px;">${escapeXml(d.aspek)} (${d.capaian})</div>
        <div style="color:#444;line-height:1.6;">${escapeXml(d.narasi)}</div>
      </div>`
            )
            .join("")
        : `<p style="color:#6B7085;font-style:italic;">Narasi rapor belum disusun / masih draf (${anak.statusRapor}).</p>`;

    const htmlDoc = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Rapor Naratif - ${escapeXml(anak.namaAnak)}</title>
</head>
<body style="font-family:Arial,sans-serif;max-width:720px;margin:32px auto;padding:24px;color:#1E2235;">
  <h1 style="margin:0 0 4px;color:#4E61F6;">PAUD Gembira RW 06</h1>
  <p style="margin:0 0 20px;color:#6B7085;">Laporan Perkembangan Anak · Semester 1 Tahun Ajaran 2026/2027</p>
  <hr style="border:none;border-top:1px solid #E6E8EE;margin-bottom:20px;" />
  <table style="width:100%;margin-bottom:24px;font-size:14px;">
    <tr><td style="padding:4px 0;color:#6B7085;width:160px;">Nama Anak</td><td><strong>${escapeXml(anak.namaAnak)}</strong></td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Nomor Induk</td><td>${escapeXml(anak.nomorInduk)}</td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Jenis Kelamin</td><td>${escapeXml(normalizeJenisKelamin(anak.jenisKelamin))}</td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Kelas</td><td>${escapeXml(anak.kelas)}</td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Orang Tua / Wali</td><td>${escapeXml(anak.namaOrangTua)}</td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Status Rapor</td><td><strong>${escapeXml(anak.statusRapor)}</strong></td></tr>
  </table>
  <h2 style="font-size:16px;margin-bottom:12px;">Capaian Perkembangan Naratif</h2>
  ${aspekHtml}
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
    "Nomor_Induk",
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
      "Nomor_Induk",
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
      <div style="border:1px solid #E6E8EE;border-radius:10px;padding:14px;margin-bottom:12px;">
        <div style="font-weight:700;color:#1E2235;margin-bottom:4px;">${escapeXml(d.aspek)} (${escapeXml(d.capaian)})</div>
        <div style="color:#444;line-height:1.6;">${escapeXml(d.narasi)}</div>
      </div>`
            )
            .join("")
        : `<p style="color:#6B7085;font-style:italic;">Belum ada dokumen narasi akhir pada periode ini (${escapeXml(r.statusRapor)}).</p>`;

    const htmlDoc = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Arsip Rapor - ${escapeXml(r.namaAnak)}</title>
</head>
<body style="font-family:Arial,sans-serif;max-width:720px;margin:32px auto;padding:24px;color:#1E2235;">
  <h1 style="margin:0 0 4px;color:#4E61F6;">PAUD Gembira RW 06</h1>
  <p style="margin:0 0 20px;color:#6B7085;">Arsip Laporan Perkembangan Anak · Semester ${escapeXml(r.semester)} Tahun Ajaran ${escapeXml(r.tahunAjaran)}</p>
  <hr style="border:none;border-top:1px solid #E6E8EE;margin-bottom:20px;" />
  <table style="width:100%;margin-bottom:24px;font-size:14px;">
    <tr><td style="padding:4px 0;color:#6B7085;width:160px;">Nama Anak</td><td><strong>${escapeXml(r.namaAnak)}</strong></td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Nomor Induk</td><td>${escapeXml(r.nomorInduk)}</td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Jenis Kelamin</td><td>${escapeXml(normalizeJenisKelamin(r.jenisKelamin))}</td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Kelas / Guru Mengajar</td><td>${escapeXml(r.kelas)} (${escapeXml(r.waliKelas)})</td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Orang Tua / Wali</td><td>${escapeXml(r.namaOrangTua)}</td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Status Rapor</td><td><strong>${escapeXml(r.statusRapor)}</strong></td></tr>
    <tr><td style="padding:4px 0;color:#6B7085;">Tanggal Disetujui</td><td>${escapeXml(r.tanggalDisetujui || "-")}</td></tr>
  </table>
  <h2 style="font-size:16px;margin-bottom:12px;">Capaian Perkembangan Naratif</h2>
  ${aspekHtml}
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
