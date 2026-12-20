import type { UserRole } from "@/lib/auth/sessionProfile";

const PUBLIC_ROUTE_PREFIXES = ["/masuk", "/lupa-kata-sandi", "/portofolio", "/api"];

export function isPublicAppPath(pathname: string): boolean {
  if (!pathname || pathname === "/") return true;
  return PUBLIC_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function getHomeRouteForRole(role: UserRole): string {
  if (role === "operator") return "/operator";
  if (role === "kepala_paud") return "/kepala";
  return "/beranda";
}

/**
 * Mengembalikan daftar peran yang diizinkan membuka pathname tertentu,
 * atau null jika rute bersifat publik.
 */
export function getAllowedRolesForPath(pathname: string): UserRole[] | null {
  if (isPublicAppPath(pathname)) return null;

  if (pathname === "/operator" || pathname.startsWith("/operator/")) {
    return ["operator"];
  }

  if (pathname === "/kepala" || pathname.startsWith("/kepala/")) {
    return ["kepala_paud"];
  }

  // Pratinjau & cetak PDF rapor serta halaman ubah sandi dipakai bersama oleh ketiga peran
  if (
    /^\/rapor\/[^/]+\/pdf\/?$/.test(pathname) ||
    pathname === "/akun/ubah-sandi" ||
    pathname === "/akun/ubah-sandi/"
  ) {
    return ["guru", "kepala_paud", "operator"];
  }

  // Seluruh rute PWA lainnya khusus untuk Guru (termasuk /beranda, /anak, /kegiatan, /catatan, /observasi, /rapor, /akun, /notifikasi)
  return ["guru"];
}

export function isRoleAllowedOnPath(pathname: string, role: UserRole): boolean {
  const allowed = getAllowedRolesForPath(pathname);
  if (allowed === null) return true;
  return allowed.includes(role);
}
