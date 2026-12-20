"use client";

const DEFAULT_PUBLIC_ORIGIN = "https://paud-gembira06.vercel.app";

export function getPublicAppOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return DEFAULT_PUBLIC_ORIGIN;
}

export function buildPortofolioUrl(
  anakIdOrToken: number | string,
  options?: { origin?: string; semester?: "1" | "2" | null }
): string {
  const base = (options?.origin ?? getPublicAppOrigin()).replace(/\/+$/, "");
  const path = `${base}/portofolio/${encodeURIComponent(String(anakIdOrToken))}`;
  if (options?.semester) {
    return `${path}?sem=${options.semester}`;
  }
  return path;
}

export function normalizeWaPhoneId(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return digits;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export function buildWhatsAppPortofolioUrl(params: {
  phone?: string | null;
  namaOrangTua?: string | null;
  namaAnak: string;
  kelas?: string;
  portofolioUrl: string;
}): string {
  const sapaan =
    params.namaOrangTua && params.namaOrangTua !== "-"
      ? `Bapak/Ibu ${params.namaOrangTua}`
      : `Orang Tua/Wali Ananda ${params.namaAnak}`;

  const message = [
    `Halo ${sapaan},`,
    `Berikut tautan resmi *Portofolio Digital Hasil Karya* Ananda *${params.namaAnak}*${
      params.kelas ? ` (${params.kelas})` : ""
    } di PAUD Gembira RW 06:`,
    "",
    params.portofolioUrl,
    "",
    `Untuk menjaga privasi foto anak, silakan masukkan *Tanggal Lahir Ananda* saat membuka halaman tersebut. Terima kasih.`,
  ].join("\n");

  const encoded = encodeURIComponent(message);
  const waPhone = normalizeWaPhoneId(params.phone);
  if (waPhone) {
    return `https://wa.me/${waPhone}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}
