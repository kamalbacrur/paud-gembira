import {
  createClient,
  createIsolatedAuthClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { offlineDb, type OfflineSyncItem } from "@/lib/offline/db";
import { computeInitials } from "@/lib/auth/sessionProfile";
import { formatIsoDateToId, getWibIsoDate } from "@/lib/utils/wibDate";
import type { AnakImportRow } from "@/lib/utils/excelAndZip";
import {
  ASPEK_LIST,
  loadAnekdotList,
  loadKaryaList,
  loadObservasiList,
  normalizeJenisKelamin,
  saveAnakList,
  saveAnekdotList,
  saveIndikatorList,
  saveKaryaList,
  saveKegiatanList,
  saveObservasiList,
  saveRaporList,
  type AnakItem,
  type AnekdotItem,
  type CapaianCode,
  type HasilKaryaItem,
  type IndikatorItem,
  type JenisKelaminLabel,
  type KegiatanItem,
  type ObservasiItem,
  type RaporAspekNarasi,
  type RaporItem,
  type RaporStatus,
} from "@/lib/data/guruStore";
import type {
  AnakCmsItem,
  GuruCmsItem,
  KelasCmsItem,
  PenggunaCmsItem,
  PeriodeCmsItem,
  SemesterHistoryRow,
  SifatKejadianAnekdot,
  TemplatAnekdotItem,
  TemplatNarasiItem,
} from "@/lib/data/cmsStore";
import {
  DEFAULT_TEMPLAT_ANEKDOT,
  inferAspekFromUraian,
  saveTemplatAnekdotCache,
} from "@/lib/data/defaultTemplatAnekdot";

interface ActiveContext {
  supabase: NonNullable<ReturnType<typeof createClient>>;
  userId: string;
  userEmail: string;
  peran: "guru" | "kepala_paud" | "operator";
  idGuru: number;
  idKelas: number;
  idKelasList: number[];
  idPeriode: number;
}

let auditLogTableAvailable: boolean | null = null;

/**
 * Mencatat aksi sensitif ke tabel append-only `public.audit_log`.
 * Gagal secara sunyi bila tabel belum dimigrasikan agar tidak mengganggu alur utama.
 */
async function recordAuditLogInSupabase(
  ctx: ActiveContext,
  entry: {
    aksi: string;
    entitas: string;
    entitasId?: string;
    ringkasan: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  if (auditLogTableAvailable === false) return;
  try {
    const { error } = await ctx.supabase.from("audit_log").insert({
      actor_auth_id: ctx.userId,
      actor_email: ctx.userEmail,
      actor_peran: ctx.peran,
      aksi: entry.aksi,
      entitas: entry.entitas,
      entitas_id: entry.entitasId ?? null,
      ringkasan: entry.ringkasan,
      metadata: entry.metadata ?? {},
    });
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("does not exist") || msg.includes("could not find the table")) {
        auditLogTableAvailable = false;
      }
      return;
    }
    auditLogTableAvailable = true;
  } catch {
    // Non-blocking audit log
  }
}

function toIsoDate(raw?: string): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return getWibIsoDate();
}

function toSqlTime(raw?: string): string {
  if (!raw) {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}:00`;
  }
  const normalized = raw.trim().replace(".", ":");
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(normalized)) {
    return normalized.length === 5 ? `${normalized}:00` : normalized;
  }
  return "09:00:00";
}

function computeAgeLabel(dob?: string): string {
  if (!dob) return "5 tahun";
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return "5 tahun";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return `${Math.max(age, 2)} tahun`;
}

function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

function friendlyDbError(rawMessage?: string): string {
  if (!rawMessage) return "Terjadi kendala saat menyimpan ke database.";
  if (rawMessage.includes("permission denied")) {
    return "Izin tabel Supabase belum aktif (42501). Jalankan file supabase/fix_all_permissions_and_seed.sql di Supabase SQL Editor.";
  }
  if (rawMessage.includes("duplicate key")) {
    return "Data sudah terdaftar (NISN / kode / email sudah digunakan).";
  }
  return rawMessage;
}

let cachedAnakNisnColumn: "nisn" | "nomor_induk" | null = null;

async function resolveAnakNisnColumn(
  supabase: NonNullable<ReturnType<typeof createClient>>
): Promise<"nisn" | "nomor_induk"> {
  if (cachedAnakNisnColumn) return cachedAnakNisnColumn;
  const { error } = await supabase.from("anak").select("nisn").limit(1);
  cachedAnakNisnColumn = error ? "nomor_induk" : "nisn";
  return cachedAnakNisnColumn;
}

function readNisnValue(row: Record<string, unknown> | null | undefined): string {
  if (!row) return "";
  return String(row.nisn ?? row.nomor_induk ?? "");
}

let cachedAnakHasBiodataLengkap: boolean | null = null;

async function resolveAnakHasBiodataLengkap(
  supabase: NonNullable<ReturnType<typeof createClient>>
): Promise<boolean> {
  if (cachedAnakHasBiodataLengkap !== null) return cachedAnakHasBiodataLengkap;
  const { error } = await supabase
    .from("anak")
    .select("nama_panggilan, tempat_lahir, agama, anak_ke, pekerjaan_ayah, pekerjaan_ibu")
    .limit(1);
  cachedAnakHasBiodataLengkap = !error;
  return cachedAnakHasBiodataLengkap;
}

const ANAK_BIODATA_EXTRA_COLS =
  ", nama_panggilan, tempat_lahir, agama, anak_ke, pekerjaan_ayah, pekerjaan_ibu";

let cachedGuruUkgColumn: "no_ukg" | "nip" | null = null;

async function resolveGuruUkgColumn(
  supabase: NonNullable<ReturnType<typeof createClient>>
): Promise<"no_ukg" | "nip"> {
  if (cachedGuruUkgColumn) return cachedGuruUkgColumn;
  const { error } = await supabase.from("guru").select("no_ukg").limit(1);
  cachedGuruUkgColumn = error ? "nip" : "no_ukg";
  return cachedGuruUkgColumn;
}

function readUkgValue(row: Record<string, unknown> | null | undefined): string {
  if (!row) return "-";
  const val = row.no_ukg ?? row.nip;
  return val ? String(val) : "-";
}

export function buildGuruSlug(nama: string): string {
  const slug = nama
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
  return slug || `guru.${Date.now().toString().slice(-5)}`;
}

export function buildGuruInternalEmail(nama: string): string {
  // Supabase Auth mewajibkan format email dengan domain valid (MX aktif) di balik layar;
  // guru tetap login hanya menggunakan Nama Lengkap tanpa perlu tahu/punya email ini.
  return `${buildGuruSlug(nama)}.pg06@gmail.com`;
}

async function ensureDefaultMasterRows(
  supabase: NonNullable<ReturnType<typeof createClient>>
): Promise<{ idGuru: number; idKelas: number; idPeriode: number }> {
  let { data: periodeRow } = await supabase
    .from("periode_penilaian")
    .select("id_periode, tahun_ajaran, semester")
    .eq("status", "aktif")
    .limit(1)
    .maybeSingle();

  if (!periodeRow) {
    const { data: createdPeriode } = await supabase
      .from("periode_penilaian")
      .upsert(
        {
          tahun_ajaran: "2026/2027",
          semester: "1",
          tanggal_mulai: "2026-07-13",
          tanggal_selesai: "2026-12-20",
          status: "aktif",
        },
        { onConflict: "tahun_ajaran,semester" }
      )
      .select("id_periode, tahun_ajaran, semester")
      .maybeSingle();
    periodeRow = createdPeriode ?? null;
  }

  // Pastikan pasangan Semester 1 & Semester 2 pada tahun ajaran aktif selalu tersedia
  const activeYear = periodeRow?.tahun_ajaran ?? "2026/2027";
  const otherSem = periodeRow?.semester === "2" ? "1" : "2";
  const { data: pairRow } = await supabase
    .from("periode_penilaian")
    .select("id_periode")
    .eq("tahun_ajaran", activeYear)
    .eq("semester", otherSem)
    .maybeSingle();

  if (!pairRow) {
    const startYear = Number(activeYear.split("/")[0]) || 2026;
    const endYear = Number(activeYear.split("/")[1]) || startYear + 1;
    await supabase.from("periode_penilaian").insert({
      tahun_ajaran: activeYear,
      semester: otherSem,
      tanggal_mulai: otherSem === "1" ? `${startYear}-07-13` : `${endYear}-01-05`,
      tanggal_selesai: otherSem === "1" ? `${startYear}-12-20` : `${endYear}-06-20`,
      status: "selesai",
    });
  }

  let { data: kelasRow } = await supabase
    .from("kelas")
    .select("id_kelas")
    .order("id_kelas", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!kelasRow) {
    const { data: createdKelas } = await supabase
      .from("kelas")
      .insert({
        nama_kelas: "Kelas A",
        tahun_ajaran: activeYear,
      })
      .select("id_kelas")
      .maybeSingle();
    kelasRow = createdKelas ?? null;
  }

  const { data: guruRow } = await supabase
    .from("guru")
    .select("id_guru")
    .order("id_guru", { ascending: true })
    .limit(1)
    .maybeSingle();

  return {
    idGuru: guruRow?.id_guru ?? 1,
    idKelas: kelasRow?.id_kelas ?? 1,
    idPeriode: periodeRow?.id_periode ?? 1,
  };
}

export async function fetchActivePeriodeFromSupabase(): Promise<PeriodeCmsItem | null> {
  if (!isSupabaseConfigured() || !isOnline()) return null;
  const supabase = createClient();
  if (!supabase) return null;
  try {
    const { data } = await supabase
      .from("periode_penilaian")
      .select("id_periode, tahun_ajaran, semester, tanggal_mulai, tanggal_selesai, status")
      .eq("status", "aktif")
      .limit(1)
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id_periode,
      tahunAjaran: data.tahun_ajaran,
      semester: data.semester === "2" ? "2" : "1",
      tanggalMulai: data.tanggal_mulai,
      tanggalSelesai: data.tanggal_selesai,
      status: "aktif",
    };
  } catch {
    return null;
  }
}

function getSessionErrorMessage(): string {
  if (!isSupabaseConfigured()) {
    return "Konfigurasi database Supabase (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY) belum terbaca di environment deployment.";
  }
  if (!isOnline()) {
    return "Koneksi internet terputus. Sambungkan internet lalu coba lagi.";
  }
  return "Sesi login Anda belum aktif atau sudah berakhir. Silakan klik Keluar lalu masuk kembali.";
}

async function getActiveContext(): Promise<ActiveContext | null> {
  if (!isSupabaseConfigured() || !isOnline()) return null;
  const supabase = createClient();
  if (!supabase) return null;

  try {
    let authUser: { id: string; email?: string } | null = null;

    const {
      data: { session },
    } = await supabase.auth.getSession();
    authUser = session?.user ?? null;

    if (!authUser) {
      try {
        const { data: refreshed } = await supabase.auth.refreshSession();
        authUser = refreshed.session?.user ?? null;
      } catch {
        // Lanjut cek getUser
      }
    }

    if (!authUser) {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        authUser = user ?? null;
      } catch {
        // Sesi benar-benar tidak tersedia
      }
    }

    if (!authUser) return null;

    let defaults = { idGuru: 1, idKelas: 1, idPeriode: 1 };
    try {
      defaults = await ensureDefaultMasterRows(supabase);
    } catch {
      // Tetap lanjutkan dengan default agar sesi valid tidak dibatalkan oleh error sekunder
    }

    let ownGuruId: number | null = null;
    let ownKelasId: number | null = null;
    const ownKelasIds: number[] = [];
    let resolvedPeran: "guru" | "kepala_paud" | "operator" = "guru";

    try {
      let { data: penggunaRow } = await supabase
        .from("pengguna")
        .select("id_pengguna, peran")
        .eq("auth_user_id", authUser.id)
        .maybeSingle();

      if (!penggunaRow && authUser.email) {
        const { data: byEmail } = await supabase
          .from("pengguna")
          .select("id_pengguna, auth_user_id, peran")
          .ilike("email", authUser.email)
          .maybeSingle();
        if (byEmail) {
          if (!byEmail.auth_user_id) {
            await supabase
              .from("pengguna")
              .update({ auth_user_id: authUser.id })
              .eq("id_pengguna", byEmail.id_pengguna);
          }
          penggunaRow = {
            id_pengguna: byEmail.id_pengguna,
            peran: byEmail.peran,
          };
        }
      }

      if (
        penggunaRow?.peran === "kepala_paud" ||
        penggunaRow?.peran === "operator"
      ) {
        resolvedPeran = penggunaRow.peran;
      }

      if (penggunaRow?.id_pengguna) {
        const { data: ownGuru } = await supabase
          .from("guru")
          .select("id_guru")
          .eq("id_pengguna", penggunaRow.id_pengguna)
          .maybeSingle();
        if (ownGuru?.id_guru) {
          ownGuruId = ownGuru.id_guru;
          const [{ data: relRows, error: relErr }, { data: legacyKelasRows }] =
            await Promise.all([
              supabase
                .from("guru_kelas")
                .select("id_kelas")
                .eq("id_guru", ownGuru.id_guru),
              supabase
                .from("kelas")
                .select("id_kelas")
                .eq("id_guru", ownGuru.id_guru),
            ]);

          if (!relErr && relRows) {
            for (const r of relRows) {
              if (r.id_kelas && !ownKelasIds.includes(r.id_kelas)) {
                ownKelasIds.push(r.id_kelas);
              }
            }
          }
          for (const lk of legacyKelasRows ?? []) {
            if (lk.id_kelas && !ownKelasIds.includes(lk.id_kelas)) {
              ownKelasIds.push(lk.id_kelas);
            }
          }

          if (ownKelasIds.length > 0) {
            ownKelasId = ownKelasIds[0];
          }
        }
      }
    } catch {
      // Abaikan error profil tambahan agar operasi utama tetap berjalan dengan sesi valid
    }

    return {
      supabase,
      userId: authUser.id,
      userEmail: authUser.email ?? "",
      peran: resolvedPeran,
      idGuru: ownGuruId ?? defaults.idGuru,
      idKelas: ownKelasId ?? defaults.idKelas,
      idKelasList: ownKelasIds,
      idPeriode: defaults.idPeriode,
    };
  } catch {
    return null;
  }
}

async function ensureKelasIdByName(
  ctx: ActiveContext,
  namaKelasRaw: string
): Promise<number> {
  const namaKelas = namaKelasRaw.trim() || "Kelas A";
  const { data: existing } = await ctx.supabase
    .from("kelas")
    .select("id_kelas")
    .eq("nama_kelas", namaKelas)
    .limit(1)
    .maybeSingle();

  if (existing?.id_kelas) return existing.id_kelas;

  const { data: created } = await ctx.supabase
    .from("kelas")
    .insert({
      nama_kelas: namaKelas,
      tahun_ajaran: "2026/2027",
    })
    .select("id_kelas")
    .maybeSingle();

  return created?.id_kelas ?? ctx.idKelas;
}

export async function getSyncConnectionStatus(): Promise<{
  mode: "supabase" | "demo";
  userEmail?: string;
}> {
  const ctx = await getActiveContext();
  if (!ctx) return { mode: "demo" };
  return { mode: "supabase", userEmail: ctx.userEmail };
}

function safeRandomUuid(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
      ""
    );
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
      16,
      20
    )}-${hex.slice(20)}`;
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function enqueueOffline(
  table: OfflineSyncItem["table"],
  action: OfflineSyncItem["action"],
  payload: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  await offlineDb.syncQueue.add({
    clientId: safeRandomUuid(),
    table,
    action,
    payload,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  });
}

async function ensurePesertaId(
  ctx: ActiveContext,
  anakId: number,
  kegiatanIdRaw?: string
): Promise<number | null> {
  let dbKegiatanId: number | null = null;
  if (kegiatanIdRaw && /^\d+$/.test(kegiatanIdRaw)) {
    dbKegiatanId = Number(kegiatanIdRaw);
  } else {
    const { data: latestKeg } = await ctx.supabase
      .from("kegiatan_pembelajaran")
      .select("id_kegiatan")
      .order("id_kegiatan", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestKeg?.id_kegiatan) {
      dbKegiatanId = latestKeg.id_kegiatan;
    } else {
      const { data: createdKeg } = await ctx.supabase
        .from("kegiatan_pembelajaran")
        .insert({
          id_kelas: ctx.idKelas,
          id_guru: ctx.idGuru,
          id_periode: ctx.idPeriode,
          judul_kegiatan: "Kegiatan Harian",
          tema: "Aktivitas Harian",
          tanggal_kegiatan: toIsoDate(),
        })
        .select("id_kegiatan")
        .single();
      dbKegiatanId = createdKeg?.id_kegiatan ?? null;
    }
  }

  if (!dbKegiatanId) return null;

  const { data: existingPeserta } = await ctx.supabase
    .from("peserta_kegiatan")
    .select("id_peserta")
    .eq("id_kegiatan", dbKegiatanId)
    .eq("id_anak", anakId)
    .maybeSingle();

  if (existingPeserta?.id_peserta) return existingPeserta.id_peserta;

  const { data: insertedPeserta } = await ctx.supabase
    .from("peserta_kegiatan")
    .insert({
      id_kegiatan: dbKegiatanId,
      id_anak: anakId,
    })
    .select("id_peserta")
    .maybeSingle();

  return insertedPeserta?.id_peserta ?? null;
}

// ============================================================================
// GURU PWA CRUD + OFFLINE SYNC
// ============================================================================

export async function syncAnekdotToSupabase(
  item: AnekdotItem
): Promise<{ id?: string; synced: boolean }> {
  const ctx = await getActiveContext();
  if (!ctx) {
    if (!isOnline()) {
      await enqueueOffline("catatan_anekdot", "insert", {
        localId: item.id,
        anakId: item.anakId,
        tanggal: toIsoDate(item.tanggal),
        waktu: toSqlTime(item.waktu),
        tempat: item.tempat,
        uraian_kejadian: item.uraianKejadian,
        analisis_guru: item.analisisGuru,
      });
    }
    return { synced: false };
  }

  const clientId = safeRandomUuid();
  const basePayload = {
    client_id: clientId,
    id_anak: item.anakId,
    id_guru: ctx.idGuru,
    tanggal: toIsoDate(item.tanggal),
    waktu: toSqlTime(item.waktu),
    tempat: item.tempat,
    uraian_kejadian: item.uraianKejadian,
    analisis_guru: item.analisisGuru,
  };

  let { data, error } = await ctx.supabase
    .from("catatan_anekdot")
    .upsert(
      {
        ...basePayload,
        aspek_tags: item.aspekTags,
      },
      { onConflict: "client_id" }
    )
    .select("id_anekdot")
    .maybeSingle();

  // Fallback apabila kolom opsional `aspek_tags` belum dimigrasikan di Supabase
  if (
    error &&
    (error.message.toLowerCase().includes("aspek_tags") ||
      error.message.toLowerCase().includes("schema cache"))
  ) {
    const retry = await ctx.supabase
      .from("catatan_anekdot")
      .upsert(basePayload, { onConflict: "client_id" })
      .select("id_anekdot")
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    await enqueueOffline("catatan_anekdot", "insert", {
      localId: item.id,
      anakId: item.anakId,
      tanggal: toIsoDate(item.tanggal),
      waktu: toSqlTime(item.waktu),
      tempat: item.tempat,
      uraian_kejadian: item.uraianKejadian,
      analisis_guru: item.analisisGuru,
    });
    return { synced: false };
  }

  return {
    id: data?.id_anekdot ? `sb-ank-${data.id_anekdot}` : item.id,
    synced: true,
  };
}

export async function updateAnekdotInSupabase(
  idRaw: string,
  uraianKejadian: string,
  analisisGuru: string,
  extra?: { tanggal?: string; waktu?: string; tempat?: string }
): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const numericId = Number(idRaw.replace("sb-ank-", ""));
  if (!numericId || Number.isNaN(numericId)) return false;

  const updatePayload: Record<string, unknown> = {
    uraian_kejadian: uraianKejadian,
    analisis_guru: analisisGuru,
  };
  if (extra?.tanggal) {
    updatePayload.tanggal = toIsoDate(extra.tanggal);
  }
  if (extra?.waktu) {
    updatePayload.waktu = toSqlTime(extra.waktu);
  }
  if (extra?.tempat) {
    updatePayload.tempat = extra.tempat.trim();
  }

  const { error } = await ctx.supabase
    .from("catatan_anekdot")
    .update(updatePayload)
    .eq("id_anekdot", numericId);
  return !error;
}

export async function deleteAnekdotInSupabase(idRaw: string): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const numericId = Number(idRaw.replace("sb-ank-", ""));
  if (!numericId || Number.isNaN(numericId)) return false;

  const { error } = await ctx.supabase
    .from("catatan_anekdot")
    .delete()
    .eq("id_anekdot", numericId);
  return !error;
}

export async function syncKegiatanToSupabase(
  item: KegiatanItem
): Promise<{ id?: string; synced: boolean }> {
  const ctx = await getActiveContext();
  if (!ctx) {
    if (!isOnline()) {
      await enqueueOffline("kegiatan_pembelajaran", "insert", {
        localId: item.id,
        judul_kegiatan: item.judul,
        tema: item.tema,
        tanggal_kegiatan: toIsoDate(item.tanggal),
        deskripsi: item.tujuan,
        pesertaIds: item.pesertaIds,
      });
    }
    return { synced: false };
  }

  const clientId = safeRandomUuid();
  const { data: keg, error } = await ctx.supabase
    .from("kegiatan_pembelajaran")
    .upsert(
      {
        client_id: clientId,
        id_kelas: ctx.idKelas,
        id_guru: ctx.idGuru,
        id_periode: ctx.idPeriode,
        judul_kegiatan: item.judul,
        tema: item.tema,
        tanggal_kegiatan: toIsoDate(item.tanggal),
        deskripsi: item.tujuan,
      },
      { onConflict: "client_id" }
    )
    .select("id_kegiatan")
    .maybeSingle();

  if (error || !keg?.id_kegiatan) {
    await enqueueOffline("kegiatan_pembelajaran", "insert", {
      localId: item.id,
      judul_kegiatan: item.judul,
      tema: item.tema,
      tanggal_kegiatan: toIsoDate(item.tanggal),
      deskripsi: item.tujuan,
      pesertaIds: item.pesertaIds,
    });
    return { synced: false };
  }

  if (item.pesertaIds.length > 0) {
    const pesertaRows = item.pesertaIds.map((idAnak) => ({
      id_kegiatan: keg.id_kegiatan,
      id_anak: idAnak,
    }));
    await ctx.supabase
      .from("peserta_kegiatan")
      .upsert(pesertaRows, { onConflict: "id_kegiatan,id_anak" });
  }

  return { id: String(keg.id_kegiatan), synced: true };
}

export async function updateKegiatanInSupabase(
  idRaw: string,
  item: KegiatanItem
): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const numericId = Number(idRaw);
  if (!numericId || Number.isNaN(numericId)) return false;

  const { error } = await ctx.supabase
    .from("kegiatan_pembelajaran")
    .update({
      judul_kegiatan: item.judul,
      tema: item.tema,
      tanggal_kegiatan: toIsoDate(item.tanggal),
      deskripsi: item.tujuan,
    })
    .eq("id_kegiatan", numericId);

  if (error) return false;

  await ctx.supabase
    .from("peserta_kegiatan")
    .delete()
    .eq("id_kegiatan", numericId)
    .not(
      "id_anak",
      "in",
      `(${item.pesertaIds.length > 0 ? item.pesertaIds.join(",") : "0"})`
    );

  if (item.pesertaIds.length > 0) {
    const pesertaRows = item.pesertaIds.map((idAnak) => ({
      id_kegiatan: numericId,
      id_anak: idAnak,
    }));
    await ctx.supabase
      .from("peserta_kegiatan")
      .upsert(pesertaRows, { onConflict: "id_kegiatan,id_anak" });
  }
  return true;
}

export async function deleteKegiatanInSupabase(idRaw: string): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const numericId = Number(idRaw);
  if (!numericId || Number.isNaN(numericId)) return false;

  const { error } = await ctx.supabase
    .from("kegiatan_pembelajaran")
    .delete()
    .eq("id_kegiatan", numericId);
  return !error;
}

export async function syncObservasiToSupabase(
  item: ObservasiItem,
  tanggalObservasiIso?: string
): Promise<{ synced: boolean }> {
  const ctx = await getActiveContext();
  if (!ctx) {
    if (!isOnline()) {
      await enqueueOffline("observasi", "insert", {
        localId: item.id,
        kegiatanId: item.kegiatanId,
        anakId: item.anakId,
        indikatorId: item.indikatorId,
        capaian: item.capaian,
        catatan_observasi: item.catatan,
      });
    }
    return { synced: false };
  }

  const idPeserta = await ensurePesertaId(ctx, item.anakId, item.kegiatanId);
  if (!idPeserta) {
    await enqueueOffline("observasi", "insert", {
      localId: item.id,
      kegiatanId: item.kegiatanId,
      anakId: item.anakId,
      indikatorId: item.indikatorId,
      capaian: item.capaian,
      catatan_observasi: item.catatan,
    });
    return { synced: false };
  }

  const upsertPayload: Record<string, unknown> = {
    id_peserta: idPeserta,
    id_indikator: item.indikatorId,
    capaian: item.capaian,
    catatan_observasi: item.catatan,
  };
  if (tanggalObservasiIso) {
    upsertPayload.tanggal_observasi = tanggalObservasiIso;
  }

  const { error } = await ctx.supabase
    .from("observasi")
    .upsert(upsertPayload, { onConflict: "id_peserta,id_indikator" });

  if (error) {
    await enqueueOffline("observasi", "insert", {
      localId: item.id,
      kegiatanId: item.kegiatanId,
      anakId: item.anakId,
      indikatorId: item.indikatorId,
      capaian: item.capaian,
      catatan_observasi: item.catatan,
    });
    return { synced: false };
  }

  return { synced: true };
}

export async function syncHasilKaryaToSupabase(
  item: HasilKaryaItem,
  rawFile?: File | null,
  tanggalUnggahIso?: string
): Promise<{
  id?: string;
  synced: boolean;
  signedUrl?: string;
  errorMessage?: string;
}> {
  const ctx = await getActiveContext();
  if (!ctx) {
    if (!isOnline()) {
      await enqueueOffline("hasil_karya", "insert", {
        localId: item.id,
        anakId: item.anakId,
        kegiatanId: item.kegiatanId,
        judul_karya: item.judulKarya,
        file_dokumentasi: item.namaFile,
        keterangan: item.keterangan,
      });
    }
    return {
      synced: false,
      errorMessage: isOnline()
        ? getSessionErrorMessage()
        : undefined,
    };
  }

  const rawExt = (item.namaFile.split(".").pop() || "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const safeBase = item.namaFile
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 48);
  let filePath = `anak-${item.anakId}/${Date.now()}-${safeBase || "karya"}.${
    rawExt || "jpg"
  }`;
  let signedUrl: string | undefined;

  if (rawFile) {
    const contentType =
      rawFile.type ||
      (rawExt === "pdf"
        ? "application/pdf"
        : rawExt === "png"
          ? "image/png"
          : "image/jpeg");

    let { data: uploaded, error: uploadError } = await ctx.supabase.storage
      .from("hasil-karya")
      .upload(filePath, rawFile, {
        cacheControl: "3600",
        upsert: true,
        contentType,
      });

    // Jika bucket belum dibuat di proyek Supabase, coba buat otomatis lalu unggah ulang
    if (
      uploadError &&
      uploadError.message.toLowerCase().includes("bucket not found")
    ) {
      await ctx.supabase.storage.createBucket("hasil-karya", { public: true });
      const retryUpload = await ctx.supabase.storage
        .from("hasil-karya")
        .upload(filePath, rawFile, {
          cacheControl: "3600",
          upsert: true,
          contentType,
        });
      uploaded = retryUpload.data;
      uploadError = retryUpload.error;
    }

    if (uploadError) {
      return {
        synced: false,
        errorMessage: `Gagal mengunggah berkas ke Storage Supabase: ${uploadError.message}`,
      };
    }

    if (uploaded?.path) {
      filePath = uploaded.path;
      const { data: signed } = await ctx.supabase.storage
        .from("hasil-karya")
        .createSignedUrl(filePath, 60 * 60 * 24 * 7);
      signedUrl = signed?.signedUrl;
    }
  }

  const idPeserta = await ensurePesertaId(ctx, item.anakId, item.kegiatanId);
  if (!idPeserta) {
    await enqueueOffline("hasil_karya", "insert", {
      localId: item.id,
      anakId: item.anakId,
      kegiatanId: item.kegiatanId,
      judul_karya: item.judulKarya,
      file_dokumentasi: filePath,
      keterangan: item.keterangan,
    });
    return {
      synced: false,
      signedUrl,
      errorMessage: "Belum dapat menyiapkan data peserta kegiatan untuk anak ini.",
    };
  }

  const insertPayload: Record<string, unknown> = {
    id_peserta: idPeserta,
    judul_karya: item.judulKarya,
    file_dokumentasi: filePath,
    keterangan: item.keterangan,
  };
  if (tanggalUnggahIso) {
    insertPayload.tanggal_unggah = tanggalUnggahIso;
  }

  const { data: inserted, error } = await ctx.supabase
    .from("hasil_karya")
    .insert(insertPayload)
    .select("id_karya")
    .maybeSingle();

  if (error) {
    await enqueueOffline("hasil_karya", "insert", {
      localId: item.id,
      anakId: item.anakId,
      kegiatanId: item.kegiatanId,
      judul_karya: item.judulKarya,
      file_dokumentasi: filePath,
      keterangan: item.keterangan,
    });
    return {
      synced: false,
      signedUrl,
      errorMessage: friendlyDbError(error.message),
    };
  }

  return {
    id: inserted?.id_karya ? `sb-kry-${inserted.id_karya}` : item.id,
    synced: true,
    signedUrl,
  };
}

export async function updateKaryaInSupabase(
  idRaw: string,
  keterangan: string
): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const numericId = Number(idRaw.replace("sb-kry-", ""));
  if (!numericId || Number.isNaN(numericId)) return false;

  const { error } = await ctx.supabase
    .from("hasil_karya")
    .update({ keterangan })
    .eq("id_karya", numericId);
  return !error;
}

export async function deleteKaryaInSupabase(idRaw: string): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const numericId = Number(idRaw.replace("sb-kry-", ""));
  if (!numericId || Number.isNaN(numericId)) return false;

  const { error } = await ctx.supabase
    .from("hasil_karya")
    .delete()
    .eq("id_karya", numericId);
  return !error;
}

export async function generateDraftNarasiFromSupabase(
  anakId: number,
  namaAnak: string
): Promise<RaporAspekNarasi[]> {
  const ctx = await getActiveContext();
  const obsList = loadObservasiList().filter((o) => o.anakId === anakId);
  const ankList = loadAnekdotList().filter((a) => a.anakId === anakId);

  const templatMap = new Map<string, string>();
  if (ctx) {
    const { data: templatRows } = await ctx.supabase
      .from("templat_narasi")
      .select("capaian, kalimat_templat, aspek_perkembangan(nama_aspek)");
    for (const row of templatRows ?? []) {
      const aObj = row.aspek_perkembangan as unknown as { nama_aspek?: string } | null;
      if (aObj?.nama_aspek) {
        templatMap.set(`${aObj.nama_aspek}::${row.capaian}`, row.kalimat_templat);
      }
    }
  }

  const latestCapaian: CapaianCode = obsList[0]?.capaian ?? "BSH";

  return ASPEK_LIST.map((aspek) => {
    const templateText =
      templatMap.get(`${aspek}::${latestCapaian}`) ??
      templatMap.get(`${aspek}::BSH`) ??
      `{nama_anak} menunjukkan perkembangan yang baik pada aspek ${aspek} selama kegiatan belajar di kelas.`;

    const baseSentence = templateText.replace(/\{nama_anak\}/g, namaAnak);
    const matchingAnk = ankList.find((a) =>
      a.aspekTags.some(
        (t) =>
          t.toLowerCase().replace(/[^a-z]/g, "") ===
          aspek.toLowerCase().replace(/[^a-z]/g, "")
      )
    );

    const narasi = matchingAnk
      ? `${baseSentence} Catatan guru: ${matchingAnk.uraianKejadian}`
      : baseSentence;

    return {
      aspek,
      capaian: latestCapaian,
      narasi,
    };
  });
}

export async function syncRaporToSupabase(
  item: RaporItem
): Promise<{ synced: boolean }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false };

  const dbStatus =
    item.status === "disetujui"
      ? "disetujui"
      : item.status === "diajukan"
        ? "diajukan"
        : "draf";

  const { data: raporRow, error } = await ctx.supabase
    .from("rapor_naratif")
    .upsert(
      {
        id_anak: item.anakId,
        id_periode: ctx.idPeriode,
        status: dbStatus,
        catatan_kepala: item.catatanKepala ?? null,
        tanggal_disetujui:
          dbStatus === "disetujui" ? new Date().toISOString() : null,
      },
      { onConflict: "id_anak,id_periode" }
    )
    .select("id_rapor")
    .maybeSingle();

  if (error || !raporRow?.id_rapor) {
    return { synced: false };
  }

  if (item.detailAspek.length > 0) {
    const { data: aspekRows } = await ctx.supabase
      .from("aspek_perkembangan")
      .select("id_aspek, nama_aspek");

    if (aspekRows && aspekRows.length > 0) {
      const detailPayload = item.detailAspek
        .map((d) => {
          const matched = aspekRows.find(
            (a) =>
              a.nama_aspek.toLowerCase().replace(/[^a-z]/g, "") ===
              d.aspek.toLowerCase().replace(/[^a-z]/g, "")
          );
          if (!matched) return null;
          return {
            id_rapor: raporRow.id_rapor,
            id_aspek: matched.id_aspek,
            narasi_draf: d.narasi,
            narasi_akhir: d.narasi,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (detailPayload.length > 0) {
        await ctx.supabase
          .from("detail_rapor")
          .upsert(detailPayload, { onConflict: "id_rapor,id_aspek" });
      }
    }
  }

  return { synced: true };
}

export async function flushOfflineSyncQueue(): Promise<{
  syncedCount: number;
  failedCount: number;
  mode: "supabase" | "demo";
}> {
  if (!isOnline()) {
    return { syncedCount: 0, failedCount: 0, mode: "demo" };
  }

  const pending = await offlineDb.syncQueue
    .where("status")
    .anyOf("pending", "failed")
    .toArray();

  const ctx = await getActiveContext();
  if (!ctx) {
    return { syncedCount: 0, failedCount: pending.length, mode: "demo" };
  }

  let syncedCount = 0;
  let failedCount = 0;

  for (const item of pending) {
    if (item.id === undefined) continue;
    try {
      let ok = false;
      const p = item.payload;

      if (item.table === "catatan_anekdot") {
        const { error } = await ctx.supabase.from("catatan_anekdot").upsert(
          {
            client_id: item.clientId,
            id_anak: Number(p.anakId ?? 1),
            id_guru: ctx.idGuru,
            tanggal: toIsoDate(String(p.tanggal ?? "")),
            waktu: toSqlTime(String(p.waktu ?? "")),
            tempat: String(p.tempat ?? "Kelas A"),
            uraian_kejadian: String(p.uraian_kejadian ?? p.uraian ?? ""),
            analisis_guru: String(p.analisis_guru ?? ""),
          },
          { onConflict: "client_id" }
        );
        ok = !error;
      } else if (item.table === "kegiatan_pembelajaran") {
        const { error } = await ctx.supabase
          .from("kegiatan_pembelajaran")
          .upsert(
            {
              client_id: item.clientId,
              id_kelas: ctx.idKelas,
              id_guru: ctx.idGuru,
              id_periode: ctx.idPeriode,
              judul_kegiatan: String(p.judul_kegiatan ?? p.judul ?? "Kegiatan"),
              tema: String(p.tema ?? p.kegiatanJudul ?? ""),
              tanggal_kegiatan: toIsoDate(String(p.tanggal_kegiatan ?? "")),
              deskripsi: String(p.deskripsi ?? ""),
            },
            { onConflict: "client_id" }
          );
        ok = !error;
      } else if (item.table === "observasi") {
        const idPeserta = await ensurePesertaId(
          ctx,
          Number(p.anakId ?? 1),
          String(p.kegiatanId ?? "")
        );
        if (idPeserta) {
          const { error } = await ctx.supabase.from("observasi").upsert(
            {
              id_peserta: idPeserta,
              id_indikator: Number(p.indikatorId ?? 1),
              capaian: (p.capaian as CapaianCode) ?? "BSH",
              catatan_observasi: String(p.catatan_observasi ?? p.catatan ?? ""),
            },
            { onConflict: "id_peserta,id_indikator" }
          );
          ok = !error;
        }
      } else if (item.table === "hasil_karya") {
        const idPeserta = await ensurePesertaId(
          ctx,
          Number(p.anakId ?? 1),
          String(p.kegiatanId ?? "")
        );
        if (idPeserta) {
          const { error } = await ctx.supabase.from("hasil_karya").upsert(
            {
              client_id: item.clientId,
              id_peserta: idPeserta,
              judul_karya: String(p.judul_karya ?? "Hasil Karya"),
              file_dokumentasi: String(p.file_dokumentasi ?? "dokumentasi.jpg"),
              keterangan: String(p.keterangan ?? ""),
            },
            { onConflict: "client_id" }
          );
          ok = !error;
        }
      }

      if (ok) {
        await offlineDb.syncQueue.update(item.id, {
          status: "synced",
          updatedAt: new Date().toISOString(),
        });
        syncedCount += 1;
      } else {
        await offlineDb.syncQueue.update(item.id, {
          status: "failed",
          updatedAt: new Date().toISOString(),
        });
        failedCount += 1;
      }
    } catch {
      failedCount += 1;
    }
  }

  if (syncedCount > 0) {
    saveAnekdotList(loadAnekdotList().map((a) => ({ ...a, synced: true })));
    saveObservasiList(loadObservasiList().map((o) => ({ ...o, synced: true })));
    saveKaryaList(loadKaryaList().map((k) => ({ ...k, synced: true })));
  }

  return { syncedCount, failedCount, mode: "supabase" };
}

export async function hydrateGuruDataFromSupabase(): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;

  try {
    const todayIso = getWibIsoDate();
    const shouldScopeToGuruKelas =
      ctx.peran === "guru" && ctx.idKelasList.length > 0;

    const [nisnCol, hasBiodata] = await Promise.all([
      resolveAnakNisnColumn(ctx.supabase),
      resolveAnakHasBiodataLengkap(ctx.supabase),
    ]);
    let anakQuery = ctx.supabase
      .from("anak")
      .select(
        `id_anak, id_kelas, ${nisnCol}, nama_anak, tanggal_lahir, jenis_kelamin, nama_orang_tua, no_telepon_orang_tua, alamat${hasBiodata ? ANAK_BIODATA_EXTRA_COLS : ""}, kelas(nama_kelas)`
      )
      .order("nama_anak", { ascending: true });

    let kegQuery = ctx.supabase
      .from("kegiatan_pembelajaran")
      .select(
        "id_kegiatan, id_kelas, judul_kegiatan, tema, tanggal_kegiatan, deskripsi, peserta_kegiatan(id_anak)"
      )
      .eq("id_periode", ctx.idPeriode)
      .order("id_kegiatan", { ascending: false })
      .limit(50);

    if (shouldScopeToGuruKelas) {
      anakQuery = anakQuery.in("id_kelas", ctx.idKelasList);
      kegQuery = kegQuery.in("id_kelas", ctx.idKelasList);
    }

    const [anakRes, indRes, kegRes, obsRes, ankRes, kryRes, rapRes, activePeriodeRes] =
      await Promise.all([
        anakQuery,
        ctx.supabase
          .from("indikator")
          .select(
            "id_indikator, id_aspek, kode_indikator, deskripsi_indikator, aspek_perkembangan(nama_aspek)"
          )
          .order("id_indikator", { ascending: true }),
        kegQuery,
        ctx.supabase
          .from("observasi")
          .select(
            "id_observasi, id_indikator, capaian, catatan_observasi, tanggal_observasi, peserta_kegiatan(id_kegiatan, id_anak, kegiatan_pembelajaran(id_periode))"
          )
          .order("id_observasi", { ascending: false })
          .limit(500),
        ctx.supabase
          .from("catatan_anekdot")
          .select(
            "id_anekdot, id_anak, tanggal, waktu, tempat, uraian_kejadian, analisis_guru, guru(nama_guru)"
          )
          .order("id_anekdot", { ascending: false })
          .limit(300),
        ctx.supabase
          .from("hasil_karya")
          .select(
            "id_karya, judul_karya, file_dokumentasi, keterangan, tanggal_unggah, peserta_kegiatan(id_kegiatan, id_anak, kegiatan_pembelajaran(id_periode))"
          )
          .order("id_karya", { ascending: false })
          .limit(300),
        ctx.supabase
          .from("rapor_naratif")
          .select(
            "id_rapor, id_anak, status, catatan_kepala, tanggal_disetujui, detail_rapor(narasi_akhir, aspek_perkembangan(nama_aspek))"
          )
          .eq("id_periode", ctx.idPeriode)
          .order("id_rapor", { ascending: false }),
        ctx.supabase
          .from("periode_penilaian")
          .select("semester, tanggal_mulai, tanggal_selesai")
          .eq("id_periode", ctx.idPeriode)
          .maybeSingle(),
      ]);

    if (anakRes.error) {
      return false;
    }

    if (indRes.data && indRes.data.length > 0) {
      const inds: IndikatorItem[] = indRes.data.map((i) => {
        const aObj = i.aspek_perkembangan as unknown as { nama_aspek?: string } | null;
        const aspek = aObj?.nama_aspek ?? "Aspek";
        return {
          id: i.id_indikator,
          idAspek: i.id_aspek,
          kode: i.kode_indikator,
          aspek,
          deskripsi: i.deskripsi_indikator,
          label: `${aspek} · ${i.deskripsi_indikator}`,
        };
      });
      saveIndikatorList(inds);
    }

    const anakItems: AnakItem[] = ((anakRes.data ?? []) as unknown as Record<string, unknown>[]).map((row) => {
      const kelasObj = row.kelas as { nama_kelas?: string } | null;
      const nama = String(row.nama_anak ?? "");
      const tgl = String(row.tanggal_lahir ?? "");
      return {
        id: Number(row.id_anak),
        inisial: computeInitials(nama),
        nama,
        namaPanggilan: row.nama_panggilan ? String(row.nama_panggilan) : "",
        kelas: kelasObj?.nama_kelas ?? "Kelas A",
        usia: computeAgeLabel(tgl),
        nomorInduk: readNisnValue(row),
        tempatLahir: row.tempat_lahir ? String(row.tempat_lahir) : "",
        tanggalLahir: tgl,
        jenisKelamin: normalizeJenisKelamin(String(row.jenis_kelamin ?? "")),
        agama: row.agama ? String(row.agama) : "Islam",
        anakKe: row.anak_ke ? String(row.anak_ke) : "",
        namaOrangTua: String(row.nama_orang_tua ?? ""),
        noTeleponOrtu: row.no_telepon_orang_tua ? String(row.no_telepon_orang_tua) : "-",
        pekerjaanAyah: row.pekerjaan_ayah ? String(row.pekerjaan_ayah) : "",
        pekerjaanIbu: row.pekerjaan_ibu ? String(row.pekerjaan_ibu) : "",
        alamat: row.alamat ? String(row.alamat) : "",
      };
    });
    saveAnakList(anakItems);

    const kegiatanItems: KegiatanItem[] = (kegRes.data ?? []).map((row) => {
      const pesertaArr =
        (row.peserta_kegiatan as unknown as { id_anak: number }[] | null) ?? [];
      const extractedTime = row.deskripsi?.match(
        /(\d{2}\.\d{2}[–-]\d{2}\.\d{2})/
      )?.[1];
      return {
        id: String(row.id_kegiatan),
        judul: row.judul_kegiatan,
        tema: row.tema ?? "Kegiatan PAUD",
        tanggal: row.tanggal_kegiatan,
        waktu: extractedTime ?? "08.00–09.00",
        aspek: "Perkembangan Anak",
        tujuan: row.deskripsi ?? "",
        status: "Berlangsung",
        isToday: row.tanggal_kegiatan === todayIso,
        pesertaIds: pesertaArr.map((p) => p.id_anak),
      };
    });
    saveKegiatanList(kegiatanItems);

    const activeAnakIdSet = new Set<number>(anakItems.map((a) => a.id));
    const activeKegiatanIdSet = new Set<number>(
      (kegRes.data ?? []).map((k) => k.id_kegiatan)
    );
    const activePeriodeStart = activePeriodeRes.data?.tanggal_mulai ?? null;
    const activePeriodeEnd = activePeriodeRes.data?.tanggal_selesai ?? null;

    // Saring observasi agar hanya menampilkan catatan pada periode semester aktif
    const observasiItems: ObservasiItem[] = (obsRes.data ?? [])
      .filter((row) => {
        const pObj = row.peserta_kegiatan as unknown as {
          id_kegiatan?: number;
          id_anak?: number;
          kegiatan_pembelajaran?: { id_periode?: number } | null;
        } | null;
        if (!pObj?.id_anak || !activeAnakIdSet.has(pObj.id_anak)) return false;
        const rowPeriodeId = pObj.kegiatan_pembelajaran?.id_periode;
        if (typeof rowPeriodeId === "number") {
          return rowPeriodeId === ctx.idPeriode;
        }
        return pObj.id_kegiatan ? activeKegiatanIdSet.has(pObj.id_kegiatan) : false;
      })
      .map((row) => {
        const pObj = row.peserta_kegiatan as unknown as {
          id_kegiatan?: number;
          id_anak?: number;
        } | null;
        const t = row.tanggal_observasi
          ? new Date(row.tanggal_observasi).toLocaleTimeString("id-ID", {
              timeZone: "Asia/Jakarta",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "09.00";
        return {
          id: `sb-obs-${row.id_observasi}`,
          kegiatanId: String(pObj?.id_kegiatan ?? ""),
          anakId: pObj?.id_anak ?? 0,
          indikatorId: row.id_indikator,
          capaian: row.capaian as CapaianCode,
          catatan: row.catatan_observasi ?? "",
          createdAt: t,
          synced: true,
        };
      });
    saveObservasiList(observasiItems);

    // Saring catatan anekdot berdasarkan siswa kelas aktif & rentang tanggal periode aktif
    const prevLocalAnekdots = loadAnekdotList();
    const anekdotItems: AnekdotItem[] = (ankRes.data ?? [])
      .filter((row) => {
        if (!activeAnakIdSet.has(row.id_anak)) return false;
        if (activePeriodeStart && activePeriodeEnd && row.tanggal) {
          return (
            row.tanggal >= activePeriodeStart && row.tanggal <= activePeriodeEnd
          );
        }
        return true;
      })
      .map((row) => {
        const waktuShort = String(row.waktu ?? "09:00").slice(0, 5).replace(":", ".");
        const gObj = row.guru as unknown as { nama_guru?: string } | null;
        const tanggalFormatted = formatIsoDateToId(row.tanggal) || row.tanggal;
        const itemId = `sb-ank-${row.id_anekdot}`;
        const prevMatched = prevLocalAnekdots.find((p) => p.id === itemId);
        const resolvedTags =
          prevMatched && prevMatched.aspekTags.length > 0
            ? prevMatched.aspekTags
            : [inferAspekFromUraian(row.uraian_kejadian)];
        return {
          id: itemId,
          anakId: row.id_anak,
          tanggal: row.tanggal,
          waktu: waktuShort,
          waktuLabel: `${tanggalFormatted} · ${waktuShort}`,
          tempat: row.tempat ?? "Kelas",
          uraianKejadian: row.uraian_kejadian,
          analisisGuru: row.analisis_guru ?? "",
          aspekTags: resolvedTags,
          updatedBy: gObj?.nama_guru ?? "Guru",
          updatedAtLabel: `${tanggalFormatted}, ${waktuShort}`,
          synced: true,
        };
      });
    saveAnekdotList(anekdotItems);

    // Saring hasil karya agar hanya menampilkan karya pada periode semester aktif (arsip tetap utuh di Riwayat & Portofolio)
    const rawKaryaRows = (kryRes.data ?? []).filter((row) => {
      const pObj = row.peserta_kegiatan as unknown as {
        id_kegiatan?: number;
        id_anak?: number;
        kegiatan_pembelajaran?: { id_periode?: number } | null;
      } | null;
      if (!pObj?.id_anak || !activeAnakIdSet.has(pObj.id_anak)) return false;
      const rowPeriodeId = pObj.kegiatan_pembelajaran?.id_periode;
      if (typeof rowPeriodeId === "number") {
        return rowPeriodeId === ctx.idPeriode;
      }
      return pObj.id_kegiatan ? activeKegiatanIdSet.has(pObj.id_kegiatan) : false;
    });
    const karyaItems: HasilKaryaItem[] = await Promise.all(
      rawKaryaRows.map(async (row) => {
        const pObj = row.peserta_kegiatan as unknown as {
          id_kegiatan?: number;
          id_anak?: number;
        } | null;
        let previewUrl: string | undefined;
        if (row.file_dokumentasi && row.file_dokumentasi.includes("/")) {
          const { data: signed } = await ctx.supabase.storage
            .from("hasil-karya")
            .createSignedUrl(row.file_dokumentasi, 60 * 60 * 24);
          previewUrl = signed?.signedUrl;
        }
        return {
          id: `sb-kry-${row.id_karya}`,
          anakId: pObj?.id_anak ?? 0,
          kegiatanId: String(pObj?.id_kegiatan ?? ""),
          judulKarya: row.judul_karya,
          namaFile: row.file_dokumentasi.split("/").pop() ?? row.file_dokumentasi,
          ukuranLabel: "Tersimpan",
          previewUrl,
          keterangan: row.keterangan ?? "",
          tanggalLabel: row.tanggal_unggah
            ? new Date(row.tanggal_unggah).toLocaleDateString("id-ID", {
                timeZone: "Asia/Jakarta",
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : todayIso,
          aspek: "Hasil Karya",
          synced: true,
        };
      })
    );
    saveKaryaList(karyaItems);

    const raporItems: RaporItem[] = anakItems.map((anak) => {
      const remote = (rapRes.data ?? []).find((r) => r.id_anak === anak.id);
      const obsCount = observasiItems.filter((o) => o.anakId === anak.id).length;
      const ankCount = anekdotItems.filter((a) => a.anakId === anak.id).length;
      const kryCount = karyaItems.filter((k) => k.anakId === anak.id).length;

      let status: RaporStatus = "data_kurang";
      if (remote) {
        status =
          remote.status === "disetujui"
            ? "disetujui"
            : remote.status === "diajukan"
              ? "diajukan"
              : remote.catatan_kepala
                ? "revisi"
                : "draf";
      } else if (obsCount + ankCount + kryCount > 0) {
        status = "siap_disusun";
      }

      const details =
        (
          remote?.detail_rapor as unknown as
            | {
                narasi_akhir?: string;
                aspek_perkembangan?: { nama_aspek?: string };
              }[]
            | null
        )?.map((d) => ({
          aspek: d.aspek_perkembangan?.nama_aspek ?? "Aspek",
          capaian: "BSH" as CapaianCode,
          narasi: d.narasi_akhir ?? "",
        })) ?? [];

      const activeSemester: "1" | "2" =
        activePeriodeRes?.data?.semester === "2" ? "2" : "1";

      return {
        anakId: anak.id,
        semester: activeSemester,
        status,
        observasiCount: obsCount,
        anekdotCount: ankCount,
        karyaCount: kryCount,
        missingAspek:
          obsCount + ankCount + kryCount === 0 ? ["Observasi", "Anekdot"] : [],
        catatanKepala: remote?.catatan_kepala ?? undefined,
        disetujuiOleh:
          remote?.status === "disetujui" ? "Kepala PAUD RW 06" : undefined,
        tanggalDisetujui: remote?.tanggal_disetujui
          ? new Date(remote.tanggal_disetujui).toLocaleDateString("id-ID", {
              timeZone: "Asia/Jakarta",
            })
          : undefined,
        savedAtLabel: "Tersinkron",
        detailAspek: details,
      };
    });
    saveRaporList(raporItems);

    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// OPERATOR & KEPALA PAUD CMS LIVE SUPABASE QUERIES & CRUD
// ============================================================================

export async function fetchOperatorDashboardStats(): Promise<{
  totalAnak: number;
  totalGuru: number;
  totalKelas: number;
  periodeLabel: string;
  dbError?: string;
}> {
  const ctx = await getActiveContext();
  if (!ctx) {
    return { totalAnak: 0, totalGuru: 0, totalKelas: 0, periodeLabel: "Sem 1" };
  }

  const [anakCount, guruCount, kelasCount, periodeRes] = await Promise.all([
    ctx.supabase.from("anak").select("id_anak", { count: "exact", head: true }),
    ctx.supabase.from("guru").select("id_guru", { count: "exact", head: true }),
    ctx.supabase.from("kelas").select("id_kelas", { count: "exact", head: true }),
    ctx.supabase
      .from("periode_penilaian")
      .select("semester, tahun_ajaran")
      .eq("status", "aktif")
      .limit(1)
      .maybeSingle(),
  ]);

  if (anakCount.error) {
    return {
      totalAnak: 0,
      totalGuru: 0,
      totalKelas: 0,
      periodeLabel: "Sem 1",
      dbError: friendlyDbError(anakCount.error.message),
    };
  }

  return {
    totalAnak: anakCount.count ?? 0,
    totalGuru: guruCount.count ?? 0,
    totalKelas: kelasCount.count ?? 0,
    periodeLabel: periodeRes.data ? `Sem ${periodeRes.data.semester}` : "Sem 1",
  };
}

export async function fetchAnakCmsFromSupabase(): Promise<{
  rows: AnakCmsItem[];
  errorMessage?: string;
}> {
  const ctx = await getActiveContext();
  if (!ctx) return { rows: [] };

  const [nisnCol, hasBiodata] = await Promise.all([
    resolveAnakNisnColumn(ctx.supabase),
    resolveAnakHasBiodataLengkap(ctx.supabase),
  ]);
  const [{ data: anakRows, error }, { data: raporRows }] = await Promise.all([
    ctx.supabase
      .from("anak")
      .select(
        `id_anak, ${nisnCol}, nama_anak, tanggal_lahir, jenis_kelamin, nama_orang_tua, no_telepon_orang_tua, alamat${hasBiodata ? ANAK_BIODATA_EXTRA_COLS : ""}, kelas(nama_kelas)`
      )
      .order("id_anak", { ascending: false }),
    ctx.supabase
      .from("rapor_naratif")
      .select("id_anak, status")
      .eq("id_periode", ctx.idPeriode),
  ]);

  if (error) {
    return { rows: [], errorMessage: friendlyDbError(error.message) };
  }

  const rows: AnakCmsItem[] = ((anakRows ?? []) as unknown as Record<string, unknown>[]).map((rec) => {
    const kelasObj = rec.kelas as unknown as { nama_kelas?: string } | null;
    const idAnakNum = Number(rec.id_anak);
    const rap = (raporRows ?? []).find((r) => r.id_anak === idAnakNum);
    const statusRapor: AnakCmsItem["statusRapor"] =
      rap?.status === "disetujui"
        ? "Disetujui"
        : rap?.status === "diajukan"
          ? "Diajukan"
          : rap?.status === "draf"
            ? "Draf"
            : "Belum";

    return {
      id: idAnakNum,
      nomorInduk: readNisnValue(rec),
      namaAnak: String(rec.nama_anak ?? ""),
      namaPanggilan: rec.nama_panggilan ? String(rec.nama_panggilan) : "",
      kelas: kelasObj?.nama_kelas ?? "Kelas A",
      jenisKelamin: normalizeJenisKelamin(String(rec.jenis_kelamin ?? "")),
      tempatLahir: rec.tempat_lahir ? String(rec.tempat_lahir) : "",
      tanggalLahir: String(rec.tanggal_lahir ?? ""),
      agama: rec.agama ? String(rec.agama) : "Islam",
      anakKe: rec.anak_ke ? String(rec.anak_ke) : "",
      namaOrangTua: String(rec.nama_orang_tua ?? ""),
      noTeleponOrtu: rec.no_telepon_orang_tua ? String(rec.no_telepon_orang_tua) : "-",
      pekerjaanAyah: rec.pekerjaan_ayah ? String(rec.pekerjaan_ayah) : "",
      pekerjaanIbu: rec.pekerjaan_ibu ? String(rec.pekerjaan_ibu) : "",
      alamat: rec.alamat ? String(rec.alamat) : "",
      statusRapor,
    };
  });

  return { rows };
}

export async function fetchAnakDetailByIdFromSupabase(
  idAnak: number
): Promise<AnakItem | null> {
  if (!idAnak || Number.isNaN(idAnak)) return null;
  const ctx = await getActiveContext();
  if (!ctx) return null;

  const [nisnCol, hasBiodata] = await Promise.all([
    resolveAnakNisnColumn(ctx.supabase),
    resolveAnakHasBiodataLengkap(ctx.supabase),
  ]);

  const { data, error } = await ctx.supabase
    .from("anak")
    .select(
      `id_anak, ${nisnCol}, nama_anak, tanggal_lahir, jenis_kelamin, nama_orang_tua, no_telepon_orang_tua, alamat${hasBiodata ? ANAK_BIODATA_EXTRA_COLS : ""}, kelas(nama_kelas)`
    )
    .eq("id_anak", idAnak)
    .maybeSingle();

  if (error || !data) return null;

  const rec = data as unknown as Record<string, unknown>;
  const kelasObj = rec.kelas as { nama_kelas?: string } | null;
  const nama = String(rec.nama_anak ?? "");
  const tgl = String(rec.tanggal_lahir ?? "");

  return {
    id: Number(rec.id_anak),
    inisial: computeInitials(nama),
    nama,
    namaPanggilan: rec.nama_panggilan ? String(rec.nama_panggilan) : "",
    kelas: kelasObj?.nama_kelas ?? "Kelas A",
    usia: computeAgeLabel(tgl),
    nomorInduk: readNisnValue(rec),
    tempatLahir: rec.tempat_lahir ? String(rec.tempat_lahir) : "",
    tanggalLahir: tgl,
    jenisKelamin: normalizeJenisKelamin(String(rec.jenis_kelamin ?? "")),
    agama: rec.agama ? String(rec.agama) : "Islam",
    anakKe: rec.anak_ke ? String(rec.anak_ke) : "",
    namaOrangTua: String(rec.nama_orang_tua ?? ""),
    noTeleponOrtu: rec.no_telepon_orang_tua
      ? String(rec.no_telepon_orang_tua)
      : "-",
    pekerjaanAyah: rec.pekerjaan_ayah ? String(rec.pekerjaan_ayah) : "",
    pekerjaanIbu: rec.pekerjaan_ibu ? String(rec.pekerjaan_ibu) : "",
    alamat: rec.alamat ? String(rec.alamat) : "",
  };
}

function toLegacyGenderCode(jk: string): "L" | "P" {
  return normalizeJenisKelamin(jk) === "Laki-Laki" ? "L" : "P";
}

function isEnumGenderMismatch(msg?: string): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes("jenis_kelamin_enum") ||
    lower.includes("invalid input value for enum")
  );
}

export async function createAnakInSupabase(payload: {
  nomorInduk: string;
  namaAnak: string;
  namaPanggilan?: string;
  kelas: string;
  jenisKelamin: JenisKelaminLabel | "L" | "P";
  tempatLahir?: string;
  tanggalLahir: string;
  agama?: string;
  anakKe?: string;
  namaOrangTua: string;
  noTeleponOrtu: string;
  pekerjaanAyah?: string;
  pekerjaanIbu?: string;
  alamat?: string;
}): Promise<{ id?: number; synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) {
    return {
      synced: false,
      errorMessage: getSessionErrorMessage(),
    };
  }

  const cleanInduk = payload.nomorInduk.trim();
  const cleanNama = payload.namaAnak.trim();
  const fullGender = normalizeJenisKelamin(payload.jenisKelamin);
  const [nisnCol, hasBiodata] = await Promise.all([
    resolveAnakNisnColumn(ctx.supabase),
    resolveAnakHasBiodataLengkap(ctx.supabase),
  ]);

  // Cek duplikasi NISN atau kombinasi Nama + Tanggal Lahir di database
  const [{ data: dupInduk }, { data: sameDobRows }] = await Promise.all([
    ctx.supabase
      .from("anak")
      .select("id_anak, nama_anak")
      .ilike(nisnCol, cleanInduk)
      .limit(1)
      .maybeSingle(),
    ctx.supabase
      .from("anak")
      .select(`id_anak, ${nisnCol}, nama_anak`)
      .eq("tanggal_lahir", payload.tanggalLahir),
  ]);

  if (dupInduk) {
    return {
      synced: false,
      errorMessage: `NISN "${cleanInduk}" sudah terdaftar atas nama ${dupInduk.nama_anak}.`,
    };
  }

  const dupNamaDob = ((sameDobRows ?? []) as unknown as Record<string, unknown>[]).find(
    (r) => String(r.nama_anak ?? "").trim().toLowerCase() === cleanNama.toLowerCase()
  );
  if (dupNamaDob) {
    return {
      synced: false,
      errorMessage: `Data anak "${cleanNama}" dengan tanggal lahir ${payload.tanggalLahir} sudah terdaftar (NISN: ${readNisnValue(dupNamaDob)}).`,
    };
  }

  const idKelas = await ensureKelasIdByName(ctx, payload.kelas);

  const biodataExtra: Record<string, unknown> = hasBiodata
    ? {
        nama_panggilan: payload.namaPanggilan?.trim() || null,
        tempat_lahir: payload.tempatLahir?.trim() || null,
        agama: payload.agama?.trim() || "Islam",
        anak_ke: payload.anakKe?.trim() || null,
        pekerjaan_ayah: payload.pekerjaanAyah?.trim() || null,
        pekerjaan_ibu: payload.pekerjaanIbu?.trim() || null,
      }
    : {};

  let { data, error } = await ctx.supabase
    .from("anak")
    .insert({
      id_kelas: idKelas,
      [nisnCol]: cleanInduk,
      nama_anak: cleanNama,
      tanggal_lahir: payload.tanggalLahir,
      jenis_kelamin: fullGender,
      nama_orang_tua: payload.namaOrangTua.trim(),
      no_telepon_orang_tua: payload.noTeleponOrtu.trim() || "-",
      alamat: payload.alamat?.trim() || null,
      ...biodataExtra,
    })
    .select("id_anak")
    .single();

  if (error && isEnumGenderMismatch(error.message)) {
    const retry = await ctx.supabase
      .from("anak")
      .insert({
        id_kelas: idKelas,
        [nisnCol]: cleanInduk,
        nama_anak: cleanNama,
        tanggal_lahir: payload.tanggalLahir,
        jenis_kelamin: toLegacyGenderCode(fullGender),
        nama_orang_tua: payload.namaOrangTua.trim(),
        no_telepon_orang_tua: payload.noTeleponOrtu.trim() || "-",
        alamat: payload.alamat?.trim() || null,
        ...biodataExtra,
      })
      .select("id_anak")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return { synced: false, errorMessage: friendlyDbError(error?.message) };
  }
  await recordAuditLogInSupabase(ctx, {
    aksi: "anak.create",
    entitas: "anak",
    entitasId: String(data.id_anak),
    ringkasan: `Menambahkan anak "${cleanNama}" (${payload.kelas})`,
    metadata: { kelas: payload.kelas, nisn: cleanInduk },
  });
  return { id: data.id_anak, synced: true };
}

export async function updateAnakInSupabase(
  idAnak: number,
  payload: {
    nomorInduk: string;
    namaAnak: string;
    namaPanggilan?: string;
    kelas: string;
    jenisKelamin: JenisKelaminLabel | "L" | "P";
    tempatLahir?: string;
    tanggalLahir: string;
    agama?: string;
    anakKe?: string;
    namaOrangTua: string;
    noTeleponOrtu: string;
    pekerjaanAyah?: string;
    pekerjaanIbu?: string;
    alamat?: string;
  }
): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanInduk = payload.nomorInduk.trim();
  const cleanNama = payload.namaAnak.trim();
  const fullGender = normalizeJenisKelamin(payload.jenisKelamin);
  const [nisnCol, hasBiodata] = await Promise.all([
    resolveAnakNisnColumn(ctx.supabase),
    resolveAnakHasBiodataLengkap(ctx.supabase),
  ]);

  const [{ data: dupInduk }, { data: sameDobRows }] = await Promise.all([
    ctx.supabase
      .from("anak")
      .select("id_anak, nama_anak")
      .ilike(nisnCol, cleanInduk)
      .neq("id_anak", idAnak)
      .limit(1)
      .maybeSingle(),
    ctx.supabase
      .from("anak")
      .select(`id_anak, ${nisnCol}, nama_anak`)
      .eq("tanggal_lahir", payload.tanggalLahir)
      .neq("id_anak", idAnak),
  ]);

  if (dupInduk) {
    return {
      synced: false,
      errorMessage: `NISN "${cleanInduk}" sudah dipakai oleh ${dupInduk.nama_anak}.`,
    };
  }

  const dupNamaDob = ((sameDobRows ?? []) as unknown as Record<string, unknown>[]).find(
    (r) => String(r.nama_anak ?? "").trim().toLowerCase() === cleanNama.toLowerCase()
  );
  if (dupNamaDob) {
    return {
      synced: false,
      errorMessage: `Anak "${cleanNama}" (${payload.tanggalLahir}) sudah terdaftar dengan NISN ${readNisnValue(dupNamaDob)}.`,
    };
  }

  const idKelas = await ensureKelasIdByName(ctx, payload.kelas);
  const updateBody: Record<string, unknown> = {
    id_kelas: idKelas,
    [nisnCol]: cleanInduk,
    nama_anak: cleanNama,
    tanggal_lahir: payload.tanggalLahir,
    jenis_kelamin: fullGender,
    nama_orang_tua: payload.namaOrangTua.trim(),
    no_telepon_orang_tua: payload.noTeleponOrtu.trim() || "-",
  };
  if (hasBiodata) {
    updateBody.nama_panggilan = payload.namaPanggilan?.trim() || null;
    updateBody.tempat_lahir = payload.tempatLahir?.trim() || null;
    updateBody.agama = payload.agama?.trim() || "Islam";
    updateBody.anak_ke = payload.anakKe?.trim() || null;
    updateBody.pekerjaan_ayah = payload.pekerjaanAyah?.trim() || null;
    updateBody.pekerjaan_ibu = payload.pekerjaanIbu?.trim() || null;
  }
  if (payload.alamat !== undefined) {
    updateBody.alamat = payload.alamat.trim() || null;
  }

  let { error } = await ctx.supabase
    .from("anak")
    .update(updateBody)
    .eq("id_anak", idAnak);

  if (error && isEnumGenderMismatch(error.message)) {
    const retry = await ctx.supabase
      .from("anak")
      .update({
        ...updateBody,
        jenis_kelamin: toLegacyGenderCode(fullGender),
      })
      .eq("id_anak", idAnak);
    error = retry.error;
  }

  if (error) {
    return { synced: false, errorMessage: friendlyDbError(error.message) };
  }
  return { synced: true };
}

export async function bulkCreateAnakInSupabase(
  rows: AnakImportRow[]
): Promise<{ insertedCount: number; skippedCount: number; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) {
    return {
      insertedCount: 0,
      skippedCount: rows.length,
      errorMessage: getSessionErrorMessage(),
    };
  }

  const [nisnCol, hasBiodata] = await Promise.all([
    resolveAnakNisnColumn(ctx.supabase),
    resolveAnakHasBiodataLengkap(ctx.supabase),
  ]);
  const { data: existingRows } = await ctx.supabase
    .from("anak")
    .select(`${nisnCol}, nama_anak, tanggal_lahir`);

  const typedExisting = (existingRows ?? []) as unknown as Record<string, unknown>[];
  const existingIndukSet = new Set(
    typedExisting.map((e) => readNisnValue(e).trim().toLowerCase())
  );
  const existingNameDobSet = new Set(
    typedExisting.map(
      (e) => `${String(e.nama_anak ?? "").trim().toLowerCase()}::${String(e.tanggal_lahir ?? "")}`
    )
  );

  let insertedCount = 0;
  let skippedCount = 0;
  let lastError: string | undefined;

  for (const r of rows) {
    const indukKey = r.nomorInduk.trim().toLowerCase();
    const nameDobKey = `${r.namaAnak.trim().toLowerCase()}::${r.tanggalLahir}`;

    if (existingIndukSet.has(indukKey) || existingNameDobSet.has(nameDobKey)) {
      skippedCount += 1;
      continue;
    }

    const idKelas = await ensureKelasIdByName(ctx, r.kelas);
    const fullGender = normalizeJenisKelamin(r.jenisKelamin);
    const biodataExtra: Record<string, unknown> = hasBiodata
      ? {
          nama_panggilan: r.namaPanggilan?.trim() || null,
          tempat_lahir: r.tempatLahir?.trim() || null,
          agama: r.agama?.trim() || "Islam",
          anak_ke: r.anakKe?.trim() || null,
          pekerjaan_ayah: r.pekerjaanAyah?.trim() || null,
          pekerjaan_ibu: r.pekerjaanIbu?.trim() || null,
        }
      : {};

    let { error } = await ctx.supabase.from("anak").insert({
      id_kelas: idKelas,
      [nisnCol]: r.nomorInduk.trim(),
      nama_anak: r.namaAnak.trim(),
      tanggal_lahir: r.tanggalLahir,
      jenis_kelamin: fullGender,
      nama_orang_tua: r.namaOrangTua.trim(),
      no_telepon_orang_tua: r.noTeleponOrtu.trim() || "-",
      alamat: r.alamat?.trim() || null,
      ...biodataExtra,
    });

    if (error && isEnumGenderMismatch(error.message)) {
      const retry = await ctx.supabase.from("anak").insert({
        id_kelas: idKelas,
        [nisnCol]: r.nomorInduk.trim(),
        nama_anak: r.namaAnak.trim(),
        tanggal_lahir: r.tanggalLahir,
        jenis_kelamin: toLegacyGenderCode(fullGender),
        nama_orang_tua: r.namaOrangTua.trim(),
        no_telepon_orang_tua: r.noTeleponOrtu.trim() || "-",
        alamat: r.alamat?.trim() || null,
        ...biodataExtra,
      });
      error = retry.error;
    }

    if (error) {
      skippedCount += 1;
      lastError = friendlyDbError(error.message);
    } else {
      existingIndukSet.add(indukKey);
      existingNameDobSet.add(nameDobKey);
      insertedCount += 1;
    }
  }

  return { insertedCount, skippedCount, errorMessage: lastError };
}

export async function deleteAnakInSupabase(idAnak: number): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const { error } = await ctx.supabase.from("anak").delete().eq("id_anak", idAnak);
  if (!error) {
    await recordAuditLogInSupabase(ctx, {
      aksi: "anak.delete",
      entitas: "anak",
      entitasId: String(idAnak),
      ringkasan: `Menghapus data anak ID ${idAnak}`,
    });
  }
  return !error;
}

async function loadKelasGuruRelations(
  supabase: NonNullable<ReturnType<typeof createClient>>
): Promise<{
  guruIdsByKelas: Map<number, number[]>;
  kelasIdsByGuru: Map<number, number[]>;
  guruNamesById: Map<number, string>;
  kelasNamesById: Map<number, string>;
  guruKelasTableReady: boolean;
}> {
  const [{ data: guruRows }, { data: kelasRows }, { data: relRows, error: relErr }] =
    await Promise.all([
      supabase
        .from("guru")
        .select("id_guru, nama_guru")
        .order("id_guru", { ascending: true }),
      supabase
        .from("kelas")
        .select("id_kelas, id_guru, nama_kelas")
        .order("id_kelas", { ascending: true }),
      supabase
        .from("guru_kelas")
        .select("id_kelas, id_guru")
        .order("id_guru_kelas", { ascending: true }),
    ]);

  const guruNamesById = new Map<number, string>();
  for (const g of guruRows ?? []) {
    guruNamesById.set(g.id_guru, g.nama_guru);
  }

  const kelasNamesById = new Map<number, string>();
  for (const k of kelasRows ?? []) {
    kelasNamesById.set(k.id_kelas, k.nama_kelas);
  }

  const guruIdsByKelas = new Map<number, number[]>();
  const kelasIdsByGuru = new Map<number, number[]>();

  const addPair = (idKelas: number, idGuru: number) => {
    if (!guruNamesById.has(idGuru) || !kelasNamesById.has(idKelas)) return;
    const gArr = guruIdsByKelas.get(idKelas) ?? [];
    if (!gArr.includes(idGuru)) {
      gArr.push(idGuru);
      guruIdsByKelas.set(idKelas, gArr);
    }
    const kArr = kelasIdsByGuru.get(idGuru) ?? [];
    if (!kArr.includes(idKelas)) {
      kArr.push(idKelas);
      kelasIdsByGuru.set(idGuru, kArr);
    }
  };

  const guruKelasTableReady = !relErr;
  if (guruKelasTableReady && relRows) {
    for (const r of relRows) {
      addPair(r.id_kelas, r.id_guru);
    }
  }

  // Jaga kompatibilitas data lama pada kolom `kelas.id_guru`
  for (const k of kelasRows ?? []) {
    if (k.id_guru) {
      const existing = guruIdsByKelas.get(k.id_kelas) ?? [];
      // Hanya tambahkan dari `kelas.id_guru` jika tabel relasi belum terisi untuk kelas ini
      if (!guruKelasTableReady || existing.length === 0) {
        addPair(k.id_kelas, k.id_guru);
      }
    }
  }

  return {
    guruIdsByKelas,
    kelasIdsByGuru,
    guruNamesById,
    kelasNamesById,
    guruKelasTableReady,
  };
}

export async function checkGuruKelasTableStatus(): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return true;
  const { error } = await ctx.supabase
    .from("guru_kelas")
    .select("id_guru_kelas")
    .limit(1);
  return !error;
}

async function syncKelasGuruListInSupabase(
  supabase: NonNullable<ReturnType<typeof createClient>>,
  idKelas: number,
  guruIdsRaw: number[]
): Promise<{ ok: boolean; errorMessage?: string }> {
  const guruIds = Array.from(
    new Set(guruIdsRaw.filter((id) => Number.isFinite(id) && id > 0))
  );
  const primaryGuruId = guruIds[0] ?? null;

  const { error: checkErr } = await supabase
    .from("guru_kelas")
    .select("id_guru_kelas")
    .limit(1);

  if (checkErr) {
    if (guruIds.length > 1) {
      return {
        ok: false,
        errorMessage:
          "Tabel relasi multi-guru (`public.guru_kelas`) belum aktif di Supabase. Jalankan file `supabase/migrate_guru_mengajar.sql` sekali di Supabase SQL Editor agar 1 kelas dapat menampung lebih dari 1 guru mengajar.",
      };
    }
    const { error: legacyErr } = await supabase
      .from("kelas")
      .update({ id_guru: primaryGuruId })
      .eq("id_kelas", idKelas);
    return legacyErr
      ? { ok: false, errorMessage: friendlyDbError(legacyErr.message) }
      : { ok: true };
  }

  await supabase.from("guru_kelas").delete().eq("id_kelas", idKelas);

  if (guruIds.length > 0) {
    const rows = guruIds.map((id_guru) => ({ id_kelas: idKelas, id_guru }));
    const { error: insErr } = await supabase
      .from("guru_kelas")
      .upsert(rows, { onConflict: "id_kelas,id_guru" });
    if (insErr) {
      return { ok: false, errorMessage: friendlyDbError(insErr.message) };
    }
  }

  // Simpan guru pertama ke `kelas.id_guru` agar FK/query lama tetap sinkron
  await supabase
    .from("kelas")
    .update({ id_guru: primaryGuruId })
    .eq("id_kelas", idKelas);

  return { ok: true };
}

async function syncGuruKelasListInSupabase(
  supabase: NonNullable<ReturnType<typeof createClient>>,
  idGuru: number,
  kelasIdsRaw: number[]
): Promise<{ ok: boolean; errorMessage?: string }> {
  const kelasIds = Array.from(
    new Set(kelasIdsRaw.filter((id) => Number.isFinite(id) && id > 0))
  );

  const { error: checkErr } = await supabase
    .from("guru_kelas")
    .select("id_guru_kelas")
    .limit(1);

  if (checkErr) {
    // Fallback sebelum SQL migrasi dijalankan: perbarui hanya kelas yang belum punya guru atau milik guru ini
    await supabase
      .from("kelas")
      .update({ id_guru: null })
      .eq("id_guru", idGuru);

    if (kelasIds.length > 0) {
      const { data: targetKelas } = await supabase
        .from("kelas")
        .select("id_kelas, id_guru, nama_kelas")
        .in("id_kelas", kelasIds);

      for (const tk of targetKelas ?? []) {
        if (tk.id_guru && tk.id_guru !== idGuru) {
          return {
            ok: false,
            errorMessage: `${tk.nama_kelas} sudah memiliki guru pengajar. Jalankan file supabase/migrate_guru_mengajar.sql sekali di Supabase SQL Editor agar 1 kelas dapat diajar oleh 2+ guru sekaligus.`,
          };
        }
        await supabase
          .from("kelas")
          .update({ id_guru: idGuru })
          .eq("id_kelas", tk.id_kelas);
      }
    }
    return { ok: true };
  }

  // Hapus relasi kelas lama milik guru ini saja (TIDAK menghapus guru rekan sekelasnya!)
  await supabase.from("guru_kelas").delete().eq("id_guru", idGuru);

  if (kelasIds.length > 0) {
    const rows = kelasIds.map((id_kelas) => ({ id_kelas, id_guru: idGuru }));
    const { error: insErr } = await supabase
      .from("guru_kelas")
      .upsert(rows, { onConflict: "id_kelas,id_guru" });
    if (insErr) {
      return { ok: false, errorMessage: friendlyDbError(insErr.message) };
    }
  }

  // Segarkan `kelas.id_guru` agar selalu menunjuk salah satu guru aktif di kelas tersebut
  const { data: allKelas } = await supabase
    .from("kelas")
    .select("id_kelas, id_guru");
  const { data: allRel } = await supabase
    .from("guru_kelas")
    .select("id_kelas, id_guru")
    .order("id_guru_kelas", { ascending: true });

  for (const k of allKelas ?? []) {
    const assigned = (allRel ?? [])
      .filter((r) => r.id_kelas === k.id_kelas)
      .map((r) => r.id_guru);
    const desiredPrimary = assigned[0] ?? null;
    if ((k.id_guru ?? null) !== desiredPrimary) {
      await supabase
        .from("kelas")
        .update({ id_guru: desiredPrimary })
        .eq("id_kelas", k.id_kelas);
    }
  }

  return { ok: true };
}

export async function fetchGuruCmsFromSupabase(): Promise<GuruCmsItem[]> {
  const ctx = await getActiveContext();
  if (!ctx) return [];

  const ukgCol = await resolveGuruUkgColumn(ctx.supabase);
  const [
    { data: guruRows },
    relations,
    { data: anakRows },
    { data: obsRows },
    { data: raporRows },
  ] = await Promise.all([
    ctx.supabase
      .from("guru")
      .select(`id_guru, id_pengguna, ${ukgCol}, nama_guru, no_telepon, pengguna(email, status_aktif)`)
      .order("id_guru", { ascending: true }),
    loadKelasGuruRelations(ctx.supabase),
    ctx.supabase.from("anak").select("id_anak, id_kelas"),
    ctx.supabase.from("observasi").select("id_observasi, peserta_kegiatan(id_anak)"),
    ctx.supabase
      .from("rapor_naratif")
      .select("id_anak, status")
      .eq("id_periode", ctx.idPeriode),
  ]);

  const observedAnakIds = new Set(
    (obsRows ?? [])
      .map(
        (o) =>
          (o.peserta_kegiatan as unknown as { id_anak?: number } | null)?.id_anak
      )
      .filter((id): id is number => Boolean(id))
  );

  return ((guruRows ?? []) as unknown as Record<string, unknown>[]).map((g) => {
    const pObj = g.pengguna as unknown as {
      email?: string;
      status_aktif?: boolean;
    } | null;

    const idGuru = Number(g.id_guru);
    const idPengguna = Number(g.id_pengguna);
    const kelasIds = relations.kelasIdsByGuru.get(idGuru) ?? [];
    const kelasNames = kelasIds
      .map((kid) => relations.kelasNamesById.get(kid))
      .filter((n): n is string => Boolean(n));

    const kelasIdSet = new Set(kelasIds);
    const anakDiKelas =
      kelasIdSet.size > 0
        ? (anakRows ?? []).filter((a) => kelasIdSet.has(a.id_kelas))
        : [];

    const observedCount = anakDiKelas.filter((a) =>
      observedAnakIds.has(a.id_anak)
    ).length;
    const raporDiajukan = anakDiKelas.filter((a) =>
      (raporRows ?? []).some(
        (r) =>
          r.id_anak === a.id_anak &&
          (r.status === "diajukan" || r.status === "disetujui")
      )
    ).length;

    return {
      id: idGuru,
      idPengguna,
      nip: readUkgValue(g),
      nama: String(g.nama_guru ?? ""),
      email: pObj?.email ?? "-",
      noTelepon: String(g.no_telepon ?? "-"),
      kelas: kelasNames.length > 0 ? kelasNames.join(", ") : "Belum ditentukan",
      kelasIds,
      kelasNames,
      statusAktif: pObj?.status_aktif ?? true,
      progresObservasi: `${observedCount}/${anakDiKelas.length} anak`,
      raporDiajukan,
      totalAnak: anakDiKelas.length,
    };
  });
}

const DISPLAY_NAME_PREFIX = "managed-by-supabase-auth::";

function encodeAuthPlaceholderWithName(nama?: string): string {
  const clean = nama?.trim();
  return clean ? `${DISPLAY_NAME_PREFIX}${clean}` : "managed-by-supabase-auth";
}

function decodeDisplayNameFromPlaceholder(raw?: string | null): string | undefined {
  if (!raw || !raw.startsWith(DISPLAY_NAME_PREFIX)) return undefined;
  const extracted = raw.slice(DISPLAY_NAME_PREFIX.length).trim();
  return extracted || undefined;
}

async function registerSupabaseAuthUserIsolated(
  email: string,
  password: string,
  meta: { nama: string; peran: string }
): Promise<{
  authUserId?: string;
  needsEmailConfirm?: boolean;
  errorMessage?: string;
}> {
  // 1. Utamakan endpoint Admin server-side jika SUPABASE_SERVICE_ROLE_KEY tersedia
  if (typeof window !== "undefined") {
    try {
      const resp = await fetch("/api/admin/create-auth-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          nama: meta.nama,
          peran: meta.peran,
        }),
      });
      const json = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        fallbackRequired?: boolean;
        authUserId?: string;
        needsEmailConfirm?: boolean;
        errorMessage?: string;
      } | null;

      if (resp.ok && json?.ok) {
        return {
          authUserId: json.authUserId,
          needsEmailConfirm: Boolean(json.needsEmailConfirm),
        };
      }
      if (!json?.fallbackRequired && resp.status !== 501) {
        return {
          errorMessage: json?.errorMessage ?? "Gagal mendaftarkan akun di server.",
        };
      }
    } catch {
      // Lanjut fallback isolated client jika endpoint tidak tersedia
    }
  }

  // 2. Fallback lokal saat SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi
  const isolated = createIsolatedAuthClient();
  if (!isolated) {
    return { errorMessage: "Konfigurasi Supabase belum tersedia." };
  }

  const { data, error } = await isolated.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: meta.nama,
        role: meta.peran,
      },
    },
  });

  if (error) {
    const lower = error.message.toLowerCase();
    // Jika email sudah ada di auth.users sebelumnya, tetap izinkan tautan ke public.pengguna
    if (lower.includes("already registered") || lower.includes("already exists")) {
      return {};
    }
    if (lower.includes("password should be at least")) {
      return { errorMessage: "Kata sandi awal minimal harus 6 karakter." };
    }
    if (lower.includes("rate limit")) {
      return {
        errorMessage:
          "Batas pembuatan akun baru per jam dari Supabase Auth tercapai. Tunggu beberapa saat atau nonaktifkan Confirm Email di Supabase Dashboard.",
      };
    }
    return { errorMessage: error.message };
  }

  const needsEmailConfirm = Boolean(data.user && !data.session);
  return {
    authUserId: data.user?.id,
    needsEmailConfirm,
  };
}

export async function createGuruInSupabase(payload: {
  nama: string;
  email?: string;
  password?: string;
  nip?: string;
  noTelepon?: string;
  kelas?: string;
  kelasIds?: number[];
}): Promise<{
  id?: number;
  synced: boolean;
  needsEmailConfirm?: boolean;
  errorMessage?: string;
}> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanNama = payload.nama.trim();
  const cleanEmail =
    payload.email?.trim().toLowerCase() || buildGuruInternalEmail(cleanNama);
  const cleanPassword = payload.password?.trim() ?? "";
  const cleanNip = payload.nip?.trim() ?? "";
  const baseUsername = buildGuruSlug(cleanNama).replace(/\./g, "_");

  if (cleanPassword.length < 8) {
    return {
      synced: false,
      errorMessage: "Kata sandi awal wajib diisi minimal 8 karakter.",
    };
  }

  const ukgCol = await resolveGuruUkgColumn(ctx.supabase);

  // Validasi ketat duplikasi No. UKG dan Nama Guru sebelum menyimpan
  const [{ data: existingUsers }, { data: existingGurusRaw }] = await Promise.all([
    ctx.supabase.from("pengguna").select("id_pengguna, email, username"),
    ctx.supabase.from("guru").select(`id_guru, id_pengguna, ${ukgCol}, nama_guru`),
  ]);

  const existingGurus = (existingGurusRaw ?? []) as unknown as Record<string, unknown>[];

  const matchedUserByEmail = (existingUsers ?? []).find(
    (u) => (u.email ?? "").trim().toLowerCase() === cleanEmail
  );

  if (matchedUserByEmail) {
    const alreadyGuru = existingGurus.find(
      (g) => Number(g.id_pengguna) === matchedUserByEmail.id_pengguna
    );
    if (alreadyGuru) {
      return {
        synced: false,
        errorMessage: `Akun guru "${String(alreadyGuru.nama_guru ?? cleanNama)}" sudah terdaftar.`,
      };
    }
  }

  const dupNama = existingGurus.find(
    (g) => String(g.nama_guru ?? "").trim().toLowerCase() === cleanNama.toLowerCase()
  );
  if (dupNama) {
    return {
      synced: false,
      errorMessage: `Guru dengan nama "${cleanNama}" sudah terdaftar di database.`,
    };
  }

  if (cleanNip && cleanNip !== "-") {
    const normalizedNip = cleanNip.replace(/\s+/g, "");
    const dupNip = existingGurus.find(
      (g) => readUkgValue(g).replace(/\s+/g, "") === normalizedNip
    );
    if (dupNip) {
      return {
        synced: false,
        errorMessage: `No. UKG "${cleanNip}" sudah terdaftar pada ${String(dupNip.nama_guru ?? "")}.`,
      };
    }
  }

  let idPengguna = matchedUserByEmail?.id_pengguna;
  let needsEmailConfirm = false;

  if (!idPengguna) {
    const authRes = await registerSupabaseAuthUserIsolated(
      cleanEmail,
      cleanPassword,
      { nama: cleanNama, peran: "guru" }
    );
    if (authRes.errorMessage) {
      return { synced: false, errorMessage: authRes.errorMessage };
    }
    needsEmailConfirm = Boolean(authRes.needsEmailConfirm);

    const usernameTaken = (existingUsers ?? []).some(
      (u) => u.username.toLowerCase() === baseUsername
    );
    const finalUsername = usernameTaken
      ? `${baseUsername}_${Date.now().toString().slice(-4)}`
      : baseUsername || `guru_${Date.now().toString().slice(-4)}`;

    const { data: userRow, error: userErr } = await ctx.supabase
      .from("pengguna")
      .insert({
        auth_user_id: authRes.authUserId ?? null,
        username: finalUsername,
        email: cleanEmail,
        password: encodeAuthPlaceholderWithName(cleanNama),
        peran: "guru",
        status_aktif: true,
      })
      .select("id_pengguna")
      .single();

    if (userErr || !userRow) {
      return { synced: false, errorMessage: friendlyDbError(userErr?.message) };
    }
    idPengguna = userRow.id_pengguna;
  }

  const { data: guruRow, error: guruErr } = await ctx.supabase
    .from("guru")
    .insert({
      id_pengguna: idPengguna,
      [ukgCol]: cleanNip || `UKG-${Date.now().toString().slice(-6)}`,
      nama_guru: cleanNama,
      no_telepon: payload.noTelepon?.trim() || "-",
    })
    .select("id_guru")
    .single();

  if (guruErr || !guruRow) {
    return { synced: false, errorMessage: friendlyDbError(guruErr?.message) };
  }

  if (payload.kelasIds && payload.kelasIds.length > 0) {
    const relRes = await syncGuruKelasListInSupabase(
      ctx.supabase,
      guruRow.id_guru,
      payload.kelasIds
    );
    if (!relRes.ok) {
      return {
        id: guruRow.id_guru,
        synced: false,
        errorMessage: relRes.errorMessage,
      };
    }
  } else if (payload.kelas?.trim()) {
    const idKelas = await ensureKelasIdByName(ctx, payload.kelas.trim());
    const relRes = await syncGuruKelasListInSupabase(
      ctx.supabase,
      guruRow.id_guru,
      [idKelas]
    );
    if (!relRes.ok) {
      return {
        id: guruRow.id_guru,
        synced: false,
        errorMessage: relRes.errorMessage,
      };
    }
  }

  return { id: guruRow.id_guru, synced: true, needsEmailConfirm };
}

export async function updateGuruInSupabase(
  idGuru: number,
  payload: {
    nama: string;
    nip?: string;
    noTelepon?: string;
    statusAktif?: boolean;
    kelasIds?: number[];
  }
): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanNama = payload.nama.trim();
  const cleanNip = payload.nip?.trim() ?? "";

  if (!cleanNama) {
    return { synced: false, errorMessage: "Nama lengkap guru wajib diisi." };
  }

  const ukgCol = await resolveGuruUkgColumn(ctx.supabase);
  const { data: existingGurusRaw } = await ctx.supabase
    .from("guru")
    .select(`id_guru, id_pengguna, ${ukgCol}, nama_guru`);

  const existingGurus = (existingGurusRaw ?? []) as unknown as Record<string, unknown>[];
  const currentRow = existingGurus.find((g) => Number(g.id_guru) === idGuru);

  const dupNama = existingGurus.find(
    (g) =>
      Number(g.id_guru) !== idGuru &&
      String(g.nama_guru ?? "").trim().toLowerCase() === cleanNama.toLowerCase()
  );
  if (dupNama) {
    return {
      synced: false,
      errorMessage: `Guru dengan nama "${cleanNama}" sudah terdaftar.`,
    };
  }

  if (cleanNip && cleanNip !== "-") {
    const normalizedNip = cleanNip.replace(/\s+/g, "");
    const dupNip = existingGurus.find(
      (g) =>
        Number(g.id_guru) !== idGuru &&
        readUkgValue(g).replace(/\s+/g, "") === normalizedNip
    );
    if (dupNip) {
      return {
        synced: false,
        errorMessage: `No. UKG "${cleanNip}" sudah dipakai oleh ${String(dupNip.nama_guru ?? "")}.`,
      };
    }
  }

  const { error: guruErr } = await ctx.supabase
    .from("guru")
    .update({
      nama_guru: cleanNama,
      [ukgCol]: cleanNip || "-",
      no_telepon: payload.noTelepon?.trim() || "-",
    })
    .eq("id_guru", idGuru);

  if (guruErr) {
    return { synced: false, errorMessage: friendlyDbError(guruErr.message) };
  }

  if (currentRow?.id_pengguna && payload.statusAktif !== undefined) {
    await ctx.supabase
      .from("pengguna")
      .update({ status_aktif: payload.statusAktif })
      .eq("id_pengguna", Number(currentRow.id_pengguna));
  }

  if (payload.kelasIds !== undefined) {
    const relRes = await syncGuruKelasListInSupabase(
      ctx.supabase,
      idGuru,
      payload.kelasIds
    );
    if (!relRes.ok) {
      return { synced: false, errorMessage: relRes.errorMessage };
    }
  }

  return { synced: true };
}

export async function deleteGuruInSupabase(
  idGuru: number
): Promise<{ deleted: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { deleted: false, errorMessage: getSessionErrorMessage() };

  const { data: targetGuru } = await ctx.supabase
    .from("guru")
    .select("id_guru, id_pengguna")
    .eq("id_guru", idGuru)
    .maybeSingle();

  // Lepaskan penugasan guru mengajar dari tabel relasi `guru_kelas` & `kelas.id_guru`
  await syncGuruKelasListInSupabase(ctx.supabase, idGuru, []);
  await ctx.supabase.from("kelas").update({ id_guru: null }).eq("id_guru", idGuru);

  // Periksa apakah ada riwayat kegiatan / catatan anekdot yang mengacu ke guru ini (ON DELETE RESTRICT)
  const [{ count: kegCount }, { count: ankCount }] = await Promise.all([
    ctx.supabase
      .from("kegiatan_pembelajaran")
      .select("id_kegiatan", { count: "exact", head: true })
      .eq("id_guru", idGuru),
    ctx.supabase
      .from("catatan_anekdot")
      .select("id_anekdot", { count: "exact", head: true })
      .eq("id_guru", idGuru),
  ]);

  if ((kegCount ?? 0) > 0 || (ankCount ?? 0) > 0) {
    const { data: fallbackGuru } = await ctx.supabase
      .from("guru")
      .select("id_guru")
      .neq("id_guru", idGuru)
      .order("id_guru", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!fallbackGuru) {
      return {
        deleted: false,
        errorMessage:
          "Guru terakhir yang sudah memiliki riwayat kegiatan/catatan anak tidak dapat dihapus agar arsip rapor tidak rusak. Gunakan fitur Nonaktifkan Akun atau tambahkan guru pengganti terlebih dahulu.",
      };
    }

    await Promise.all([
      ctx.supabase
        .from("kegiatan_pembelajaran")
        .update({ id_guru: fallbackGuru.id_guru })
        .eq("id_guru", idGuru),
      ctx.supabase
        .from("catatan_anekdot")
        .update({ id_guru: fallbackGuru.id_guru })
        .eq("id_guru", idGuru),
    ]);
  }

  const { error } = await ctx.supabase.from("guru").delete().eq("id_guru", idGuru);
  if (error) {
    return { deleted: false, errorMessage: friendlyDbError(error.message) };
  }

  if (targetGuru?.id_pengguna) {
    const { data: pRow } = await ctx.supabase
      .from("pengguna")
      .select("auth_user_id")
      .eq("id_pengguna", targetGuru.id_pengguna)
      .maybeSingle();

    if (pRow?.auth_user_id) {
      await ctx.supabase
        .from("pengguna")
        .update({ status_aktif: false })
        .eq("id_pengguna", targetGuru.id_pengguna);
    } else {
      await ctx.supabase
        .from("pengguna")
        .delete()
        .eq("id_pengguna", targetGuru.id_pengguna);
    }
  }

  return { deleted: true };
}

export async function fetchKelasCmsFromSupabase(): Promise<KelasCmsItem[]> {
  const ctx = await getActiveContext();
  if (!ctx) return [];

  const [{ data: kelasRows }, relations, { data: anakRows }] = await Promise.all([
    ctx.supabase
      .from("kelas")
      .select("id_kelas, id_guru, nama_kelas, tahun_ajaran")
      .order("id_kelas", { ascending: true }),
    loadKelasGuruRelations(ctx.supabase),
    ctx.supabase.from("anak").select("id_anak, id_kelas"),
  ]);

  return (kelasRows ?? []).map((k) => {
    const guruIds = relations.guruIdsByKelas.get(k.id_kelas) ?? [];
    const guruNames = guruIds
      .map((gid) => relations.guruNamesById.get(gid))
      .filter((n): n is string => Boolean(n));
    const guruMengajar =
      guruNames.length > 0 ? guruNames.join(", ") : "Belum ditentukan";
    const jumlahAnak = (anakRows ?? []).filter(
      (a) => a.id_kelas === k.id_kelas
    ).length;
    return {
      id: k.id_kelas,
      idGuru: guruIds[0] ?? k.id_guru ?? null,
      guruIds,
      guruNames,
      namaKelas: k.nama_kelas,
      tahunAjaran: k.tahun_ajaran,
      guruMengajar,
      waliKelas: guruMengajar,
      jumlahAnak,
    };
  });
}

export async function createKelasInSupabase(payload: {
  namaKelas: string;
  tahunAjaran: string;
  idGuru?: number | null;
  guruIds?: number[];
}): Promise<{ id?: number; synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanKelas = payload.namaKelas.trim();
  const cleanTahun = payload.tahunAjaran.trim() || "2026/2027";
  const desiredGuruIds =
    payload.guruIds !== undefined
      ? payload.guruIds
      : payload.idGuru
        ? [payload.idGuru]
        : [];

  const { data: existingKelas } = await ctx.supabase
    .from("kelas")
    .select("id_kelas, nama_kelas")
    .ilike("nama_kelas", cleanKelas)
    .eq("tahun_ajaran", cleanTahun)
    .limit(1)
    .maybeSingle();

  if (existingKelas) {
    return {
      synced: false,
      errorMessage: `Kelas "${existingKelas.nama_kelas}" untuk tahun ajaran ${cleanTahun} sudah terdaftar.`,
    };
  }

  const { data, error } = await ctx.supabase
    .from("kelas")
    .insert({
      nama_kelas: cleanKelas,
      tahun_ajaran: cleanTahun,
      id_guru: desiredGuruIds[0] ?? null,
    })
    .select("id_kelas")
    .single();

  if (error || !data) {
    return { synced: false, errorMessage: friendlyDbError(error?.message) };
  }

  if (desiredGuruIds.length > 0) {
    const relRes = await syncKelasGuruListInSupabase(
      ctx.supabase,
      data.id_kelas,
      desiredGuruIds
    );
    if (!relRes.ok) {
      return {
        id: data.id_kelas,
        synced: false,
        errorMessage: relRes.errorMessage,
      };
    }
  }

  return { id: data.id_kelas, synced: true };
}

export async function updateKelasInSupabase(
  idKelas: number,
  payload: {
    namaKelas: string;
    tahunAjaran: string;
    idGuru?: number | null;
    guruIds?: number[];
  }
): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanKelas = payload.namaKelas.trim();
  const cleanTahun = payload.tahunAjaran.trim() || "2026/2027";
  const desiredGuruIds =
    payload.guruIds !== undefined
      ? payload.guruIds
      : payload.idGuru
        ? [payload.idGuru]
        : [];

  if (!cleanKelas) {
    return { synced: false, errorMessage: "Nama kelas wajib diisi." };
  }

  const { data: dupKelas } = await ctx.supabase
    .from("kelas")
    .select("id_kelas, nama_kelas")
    .ilike("nama_kelas", cleanKelas)
    .eq("tahun_ajaran", cleanTahun)
    .neq("id_kelas", idKelas)
    .limit(1)
    .maybeSingle();

  if (dupKelas) {
    return {
      synced: false,
      errorMessage: `Kelas "${dupKelas.nama_kelas}" pada tahun ajaran ${cleanTahun} sudah terdaftar.`,
    };
  }

  const { error } = await ctx.supabase
    .from("kelas")
    .update({
      nama_kelas: cleanKelas,
      tahun_ajaran: cleanTahun,
      id_guru: desiredGuruIds[0] ?? null,
    })
    .eq("id_kelas", idKelas);

  if (error) {
    return { synced: false, errorMessage: friendlyDbError(error.message) };
  }

  const relRes = await syncKelasGuruListInSupabase(
    ctx.supabase,
    idKelas,
    desiredGuruIds
  );
  if (!relRes.ok) {
    return { synced: false, errorMessage: relRes.errorMessage };
  }

  return { synced: true };
}

export async function deleteKelasInSupabase(
  idKelas: number
): Promise<{ deleted: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { deleted: false, errorMessage: getSessionErrorMessage() };

  const { count: anakCount } = await ctx.supabase
    .from("anak")
    .select("id_anak", { count: "exact", head: true })
    .eq("id_kelas", idKelas);

  if ((anakCount ?? 0) > 0) {
    return {
      deleted: false,
      errorMessage: `Kelas ini masih berisi ${anakCount} siswa aktif. Pindahkan siswa ke kelas lain di menu Data Anak terlebih dahulu.`,
    };
  }

  const { error } = await ctx.supabase
    .from("kelas")
    .delete()
    .eq("id_kelas", idKelas);
  if (error) {
    return { deleted: false, errorMessage: friendlyDbError(error.message) };
  }
  await recordAuditLogInSupabase(ctx, {
    aksi: "kelas.delete",
    entitas: "kelas",
    entitasId: String(idKelas),
    ringkasan: `Menghapus kelas ID ${idKelas}`,
  });
  return { deleted: true };
}

export async function fetchKurikulumCmsFromSupabase(): Promise<{
  periodeList: PeriodeCmsItem[];
  indikatorList: IndikatorItem[];
  templatList: TemplatNarasiItem[];
  aspekList: { id: number; nama: string }[];
}> {
  const ctx = await getActiveContext();
  if (!ctx) {
    return { periodeList: [], indikatorList: [], templatList: [], aspekList: [] };
  }

  const [perRes, aspRes, indRes, tmpRes] = await Promise.all([
    ctx.supabase
      .from("periode_penilaian")
      .select(
        "id_periode, tahun_ajaran, semester, tanggal_mulai, tanggal_selesai, status"
      )
      .order("id_periode", { ascending: true }),
    ctx.supabase
      .from("aspek_perkembangan")
      .select("id_aspek, nama_aspek")
      .order("id_aspek", { ascending: true }),
    ctx.supabase
      .from("indikator")
      .select(
        "id_indikator, id_aspek, kode_indikator, deskripsi_indikator, aspek_perkembangan(nama_aspek)"
      )
      .order("id_indikator", { ascending: true }),
    ctx.supabase
      .from("templat_narasi")
      .select(
        "id_templat, capaian, kalimat_templat, aspek_perkembangan(nama_aspek)"
      )
      .order("id_templat", { ascending: true }),
  ]);

  const rawPeriods: PeriodeCmsItem[] = (perRes.data ?? []).map((p) => ({
    id: p.id_periode,
    tahunAjaran: p.tahun_ajaran,
    semester: p.semester === "2" ? "2" : "1",
    tanggalMulai: p.tanggal_mulai,
    tanggalSelesai: p.tanggal_selesai,
    status: p.status === "selesai" ? "selesai" : "aktif",
  }));

  // Hanya tampilkan 2 state utama (Semester 1 & Semester 2) untuk tahun ajaran berjalan
  const activeRow =
    rawPeriods.find((p) => p.status === "aktif") ?? rawPeriods[0];
  const currentYear = activeRow?.tahunAjaran ?? "2026/2027";
  const sem1 = rawPeriods.find(
    (p) => p.tahunAjaran === currentYear && p.semester === "1"
  );
  const sem2 = rawPeriods.find(
    (p) => p.tahunAjaran === currentYear && p.semester === "2"
  );

  const periodeList: PeriodeCmsItem[] = [sem1, sem2].filter(
    (x): x is PeriodeCmsItem => Boolean(x)
  );

  const aspekList = (aspRes.data ?? []).map((a) => ({
    id: a.id_aspek,
    nama: a.nama_aspek,
  }));

  const indikatorList: IndikatorItem[] = (indRes.data ?? []).map((i) => {
    const aObj = i.aspek_perkembangan as unknown as { nama_aspek?: string } | null;
    const aspek = aObj?.nama_aspek ?? "Aspek";
    return {
      id: i.id_indikator,
      idAspek: i.id_aspek,
      kode: i.kode_indikator,
      aspek,
      deskripsi: i.deskripsi_indikator,
      label: `${aspek} · ${i.deskripsi_indikator}`,
    };
  });

  if (indikatorList.length > 0) {
    saveIndikatorList(indikatorList);
  }

  const templatList: TemplatNarasiItem[] = (tmpRes.data ?? []).map((t) => {
    const aObj = t.aspek_perkembangan as unknown as { nama_aspek?: string } | null;
    return {
      id: t.id_templat,
      aspek: aObj?.nama_aspek ?? "Aspek",
      capaian: t.capaian as CapaianCode,
      kalimat: t.kalimat_templat,
    };
  });

  return { periodeList, indikatorList, templatList, aspekList };
}

export async function activatePeriodeInSupabase(idPeriode: number): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  await ctx.supabase
    .from("periode_penilaian")
    .update({ status: "selesai" })
    .neq("id_periode", idPeriode);
  const { error } = await ctx.supabase
    .from("periode_penilaian")
    .update({ status: "aktif" })
    .eq("id_periode", idPeriode);
  if (!error && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("pg-periode-updated"));
  }
  if (!error) {
    await recordAuditLogInSupabase(ctx, {
      aksi: "periode.activate",
      entitas: "periode_penilaian",
      entitasId: String(idPeriode),
      ringkasan: `Mengaktifkan periode penilaian ID ${idPeriode}`,
    });
  }
  return !error;
}

export async function upsertPeriodeInSupabase(payload: {
  idPeriode?: number | null;
  tahunAjaran: string;
  semester: "1" | "2";
  tanggalMulai: string;
  tanggalSelesai: string;
}): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanTahun = payload.tahunAjaran.trim();
  if (!cleanTahun) {
    return { synced: false, errorMessage: "Tahun ajaran wajib diisi (contoh: 2026/2027)." };
  }
  if (!payload.tanggalMulai || !payload.tanggalSelesai) {
    return { synced: false, errorMessage: "Tanggal mulai dan tanggal selesai wajib dipilih." };
  }
  if (payload.tanggalSelesai < payload.tanggalMulai) {
    return {
      synced: false,
      errorMessage: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
    };
  }

  if (payload.idPeriode) {
    const { data: currentRow } = await ctx.supabase
      .from("periode_penilaian")
      .select("tahun_ajaran, status")
      .eq("id_periode", payload.idPeriode)
      .maybeSingle();

    // Jika tahun ajaran masih sama, perbarui rentang tanggal langsung
    if (!currentRow || currentRow.tahun_ajaran === cleanTahun) {
      const { error } = await ctx.supabase
        .from("periode_penilaian")
        .update({
          tanggal_mulai: payload.tanggalMulai,
          tanggal_selesai: payload.tanggalSelesai,
        })
        .eq("id_periode", payload.idPeriode);
      if (error) return { synced: false, errorMessage: friendlyDbError(error.message) };
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("pg-periode-updated"));
      }
      return { synced: true };
    }

    // Jika berganti ke tahun ajaran baru, simpan tahun lama sebagai riwayat 'selesai' dan aktifkan tahun baru
    await ctx.supabase
      .from("periode_penilaian")
      .update({ status: "selesai" })
      .neq("id_periode", 0);

    const startYear = Number(cleanTahun.split("/")[0]) || 2026;
    const endYear = Number(cleanTahun.split("/")[1]) || startYear + 1;
    const otherSem: "1" | "2" = payload.semester === "1" ? "2" : "1";

    const { error: upErr } = await ctx.supabase.from("periode_penilaian").upsert(
      [
        {
          tahun_ajaran: cleanTahun,
          semester: payload.semester,
          tanggal_mulai: payload.tanggalMulai,
          tanggal_selesai: payload.tanggalSelesai,
          status: "aktif",
        },
        {
          tahun_ajaran: cleanTahun,
          semester: otherSem,
          tanggal_mulai: otherSem === "1" ? `${startYear}-07-13` : `${endYear}-01-05`,
          tanggal_selesai: otherSem === "1" ? `${startYear}-12-20` : `${endYear}-06-20`,
          status: "selesai",
        },
      ],
      { onConflict: "tahun_ajaran,semester" }
    );
    if (upErr) return { synced: false, errorMessage: friendlyDbError(upErr.message) };
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("pg-periode-updated"));
    }
    return { synced: true };
  }

  const { error } = await ctx.supabase.from("periode_penilaian").upsert(
    {
      tahun_ajaran: cleanTahun,
      semester: payload.semester,
      tanggal_mulai: payload.tanggalMulai,
      tanggal_selesai: payload.tanggalSelesai,
      status: "selesai",
    },
    { onConflict: "tahun_ajaran,semester" }
  );
  if (error) return { synced: false, errorMessage: friendlyDbError(error.message) };
  return { synced: true };
}

export async function createIndikatorInSupabase(payload: {
  idAspek: number;
  kode: string;
  deskripsi: string;
}): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };
  const cleanKode = payload.kode.trim().toUpperCase();

  const { data: dup } = await ctx.supabase
    .from("indikator")
    .select("id_indikator")
    .ilike("kode_indikator", cleanKode)
    .maybeSingle();

  if (dup) {
    return {
      synced: false,
      errorMessage: `Kode indikator "${cleanKode}" sudah terdaftar. Gunakan kode lain (contoh: KOG-02).`,
    };
  }

  const { error } = await ctx.supabase.from("indikator").insert({
    id_aspek: payload.idAspek,
    kode_indikator: cleanKode,
    deskripsi_indikator: payload.deskripsi.trim(),
  });
  if (error) return { synced: false, errorMessage: friendlyDbError(error.message) };
  return { synced: true };
}

export async function updateIndikatorInSupabase(
  idIndikator: number,
  payload: {
    idAspek: number;
    kode: string;
    deskripsi: string;
  }
): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanKode = payload.kode.trim().toUpperCase();
  if (!cleanKode || !payload.deskripsi.trim()) {
    return { synced: false, errorMessage: "Kode dan deskripsi indikator wajib diisi." };
  }

  const { data: dup } = await ctx.supabase
    .from("indikator")
    .select("id_indikator")
    .ilike("kode_indikator", cleanKode)
    .neq("id_indikator", idIndikator)
    .maybeSingle();

  if (dup) {
    return {
      synced: false,
      errorMessage: `Kode indikator "${cleanKode}" sudah digunakan oleh indikator lain.`,
    };
  }

  const { error } = await ctx.supabase
    .from("indikator")
    .update({
      id_aspek: payload.idAspek,
      kode_indikator: cleanKode,
      deskripsi_indikator: payload.deskripsi.trim(),
    })
    .eq("id_indikator", idIndikator);

  if (error) return { synced: false, errorMessage: friendlyDbError(error.message) };
  return { synced: true };
}

export async function deleteIndikatorInSupabase(
  idIndikator: number
): Promise<{ deleted: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { deleted: false, errorMessage: getSessionErrorMessage() };

  const { count: obsCount } = await ctx.supabase
    .from("observasi")
    .select("id_observasi", { count: "exact", head: true })
    .eq("id_indikator", idIndikator);

  if ((obsCount ?? 0) > 0) {
    return {
      deleted: false,
      errorMessage: `Indikator ini sudah dipakai pada ${obsCount} catatan observasi anak. Gunakan fitur Ubah agar data observasi siswa tetap terjaga.`,
    };
  }

  const { error } = await ctx.supabase
    .from("indikator")
    .delete()
    .eq("id_indikator", idIndikator);

  if (error) return { deleted: false, errorMessage: friendlyDbError(error.message) };
  return { deleted: true };
}

export async function updateTemplatNarasiInSupabase(
  idTemplat: number,
  kalimat: string
): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const { error } = await ctx.supabase
    .from("templat_narasi")
    .update({ kalimat_templat: kalimat })
    .eq("id_templat", idTemplat);
  return !error;
}

export async function fetchTemplatAnekdotFromSupabase(options?: {
  onlyActive?: boolean;
}): Promise<{ rows: TemplatAnekdotItem[]; migrated: boolean }> {
  const ctx = await getActiveContext();
  if (!ctx) {
    return {
      rows: options?.onlyActive
        ? DEFAULT_TEMPLAT_ANEKDOT.filter((t) => t.statusAktif)
        : DEFAULT_TEMPLAT_ANEKDOT,
      migrated: false,
    };
  }

  let query = ctx.supabase
    .from("templat_anekdot")
    .select(
      "id_templat_anekdot, id_aspek, label_singkat, sifat_kejadian, templat_uraian, templat_tindak_lanjut, status_aktif, urutan, aspek_perkembangan(nama_aspek)"
    )
    .order("urutan", { ascending: true })
    .order("id_templat_anekdot", { ascending: true });

  if (options?.onlyActive) {
    query = query.eq("status_aktif", true);
  }

  const { data, error } = await query;

  if (error) {
    const msg = (error.message ?? "").toLowerCase();
    const tableMissing =
      msg.includes("does not exist") ||
      msg.includes("relation") ||
      msg.includes("schema cache");
    return {
      rows: options?.onlyActive
        ? DEFAULT_TEMPLAT_ANEKDOT.filter((t) => t.statusAktif)
        : DEFAULT_TEMPLAT_ANEKDOT,
      migrated: !tableMissing,
    };
  }

  const mapped: TemplatAnekdotItem[] = (data ?? []).map((row) => {
    const aObj = row.aspek_perkembangan as unknown as {
      nama_aspek?: string;
    } | null;
    return {
      id: row.id_templat_anekdot,
      idAspek: row.id_aspek,
      aspek: aObj?.nama_aspek ?? "Sosial Emosional",
      labelSingkat: row.label_singkat,
      sifatKejadian:
        row.sifat_kejadian === "pendampingan" ? "pendampingan" : "positif",
      templatUraian: row.templat_uraian,
      templatTindakLanjut: row.templat_tindak_lanjut,
      statusAktif: row.status_aktif !== false,
      urutan: row.urutan ?? 0,
    };
  });

  if (mapped.length > 0) {
    saveTemplatAnekdotCache(mapped);
  }

  return { rows: mapped, migrated: true };
}

export async function createTemplatAnekdotInSupabase(payload: {
  idAspek: number;
  labelSingkat: string;
  sifatKejadian: SifatKejadianAnekdot;
  templatUraian: string;
  templatTindakLanjut: string;
  statusAktif?: boolean;
}): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanLabel = payload.labelSingkat.trim();
  const cleanUraian = payload.templatUraian.trim();
  const cleanTindak = payload.templatTindakLanjut.trim();

  if (!cleanLabel || !cleanUraian || !cleanTindak) {
    return {
      synced: false,
      errorMessage:
        "Label singkat, templat uraian kejadian, dan templat tindak lanjut wajib diisi.",
    };
  }

  const { error } = await ctx.supabase.from("templat_anekdot").insert({
    id_aspek: payload.idAspek,
    label_singkat: cleanLabel,
    sifat_kejadian: payload.sifatKejadian,
    templat_uraian: cleanUraian,
    templat_tindak_lanjut: cleanTindak,
    status_aktif: payload.statusAktif ?? true,
  });

  if (error) {
    return { synced: false, errorMessage: friendlyDbError(error.message) };
  }
  return { synced: true };
}

export async function updateTemplatAnekdotInSupabase(
  idTemplat: number,
  payload: {
    idAspek: number;
    labelSingkat: string;
    sifatKejadian: SifatKejadianAnekdot;
    templatUraian: string;
    templatTindakLanjut: string;
    statusAktif: boolean;
  }
): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanLabel = payload.labelSingkat.trim();
  const cleanUraian = payload.templatUraian.trim();
  const cleanTindak = payload.templatTindakLanjut.trim();

  if (!cleanLabel || !cleanUraian || !cleanTindak) {
    return {
      synced: false,
      errorMessage:
        "Label singkat, templat uraian kejadian, dan templat tindak lanjut wajib diisi.",
    };
  }

  const { error } = await ctx.supabase
    .from("templat_anekdot")
    .update({
      id_aspek: payload.idAspek,
      label_singkat: cleanLabel,
      sifat_kejadian: payload.sifatKejadian,
      templat_uraian: cleanUraian,
      templat_tindak_lanjut: cleanTindak,
      status_aktif: payload.statusAktif,
    })
    .eq("id_templat_anekdot", idTemplat);

  if (error) {
    return { synced: false, errorMessage: friendlyDbError(error.message) };
  }
  return { synced: true };
}

export async function toggleTemplatAnekdotStatusInSupabase(
  idTemplat: number,
  statusAktif: boolean
): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const { error } = await ctx.supabase
    .from("templat_anekdot")
    .update({ status_aktif: statusAktif })
    .eq("id_templat_anekdot", idTemplat);

  if (error) {
    return { synced: false, errorMessage: friendlyDbError(error.message) };
  }
  return { synced: true };
}

export async function deleteTemplatAnekdotInSupabase(
  idTemplat: number
): Promise<{ deleted: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { deleted: false, errorMessage: getSessionErrorMessage() };

  const { error } = await ctx.supabase
    .from("templat_anekdot")
    .delete()
    .eq("id_templat_anekdot", idTemplat);

  if (error) {
    return { deleted: false, errorMessage: friendlyDbError(error.message) };
  }
  await recordAuditLogInSupabase(ctx, {
    aksi: "templat_anekdot.delete",
    entitas: "templat_anekdot",
    entitasId: String(idTemplat),
    ringkasan: `Menghapus templat anekdot ID ${idTemplat}`,
  });
  return { deleted: true };
}

export async function fetchPenggunaCmsFromSupabase(): Promise<PenggunaCmsItem[]> {
  const ctx = await getActiveContext();
  if (!ctx) return [];

  const { data } = await ctx.supabase
    .from("pengguna")
    .select(
      "id_pengguna, username, email, password, peran, status_aktif, guru(nama_guru)"
    )
    .order("peran", { ascending: true })
    .order("id_pengguna", { ascending: true });

  return (data ?? []).map((u) => {
    const gObj = u.guru as unknown as
      | { nama_guru?: string }
      | { nama_guru?: string }[]
      | null;
    const guruName = Array.isArray(gObj) ? gObj[0]?.nama_guru : gObj?.nama_guru;
    const encodedName = decodeDisplayNameFromPlaceholder(u.password);
    const fallbackName =
      u.peran === "operator"
        ? "Operator PAUD"
        : u.peran === "kepala_paud"
          ? "Kepala PAUD RW 06"
          : u.username;

    return {
      id: u.id_pengguna,
      username: u.username,
      nama: guruName ?? encodedName ?? fallbackName,
      email: u.email ?? "-",
      peran: u.peran as PenggunaCmsItem["peran"],
      statusAktif: u.status_aktif,
    };
  });
}

export async function createPenggunaInSupabase(payload: {
  nama: string;
  email?: string;
  username?: string;
  password: string;
  peran: PenggunaCmsItem["peran"];
  nip?: string;
  noTelepon?: string;
  kelasAwal?: string;
}): Promise<{
  id?: number;
  synced: boolean;
  needsEmailConfirm?: boolean;
  errorMessage?: string;
}> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanNama = payload.nama.trim();
  const isGuru = payload.peran === "guru";
  const cleanEmail =
    payload.email?.trim().toLowerCase() ||
    (isGuru ? buildGuruInternalEmail(cleanNama) : "");
  const cleanUsername =
    payload.username?.trim().toLowerCase().replace(/\s+/g, "") ||
    (isGuru ? buildGuruSlug(cleanNama).replace(/\./g, "_") : "");
  const cleanPassword = payload.password.trim();
  const cleanNip = payload.nip?.trim() ?? "";

  if (!cleanNama || !cleanPassword || (!isGuru && (!cleanEmail || !cleanUsername))) {
    return {
      synced: false,
      errorMessage: isGuru
        ? "Nama lengkap guru dan kata sandi awal wajib diisi."
        : "Nama lengkap, email, username, dan kata sandi wajib diisi.",
    };
  }
  if (!isGuru && !cleanEmail.includes("@")) {
    return {
      synced: false,
      errorMessage: "Format alamat email belum valid (contoh: nama@gmail.com).",
    };
  }
  if (cleanPassword.length < 6) {
    return {
      synced: false,
      errorMessage: "Kata sandi minimal 6 karakter (ketentuan Supabase Auth).",
    };
  }

  const ukgCol = await resolveGuruUkgColumn(ctx.supabase);
  const [{ data: existingUsers }, { data: existingGurusRaw }] = await Promise.all([
    ctx.supabase.from("pengguna").select("id_pengguna, email, username"),
    ctx.supabase.from("guru").select(`id_guru, ${ukgCol}, nama_guru`),
  ]);

  const existingGurus = (existingGurusRaw ?? []) as unknown as Record<string, unknown>[];

  if (
    !isGuru &&
    (existingUsers ?? []).some(
      (u) => (u.email ?? "").trim().toLowerCase() === cleanEmail
    )
  ) {
    return {
      synced: false,
      errorMessage: `Email "${cleanEmail}" sudah terdaftar pada akun pengguna lain.`,
    };
  }

  let finalUsername = cleanUsername;
  if (
    (existingUsers ?? []).some(
      (u) => u.username.trim().toLowerCase() === finalUsername
    )
  ) {
    if (isGuru) {
      finalUsername = `${cleanUsername}_${Date.now().toString().slice(-4)}`;
    } else {
      return {
        synced: false,
        errorMessage: `Username "${cleanUsername}" sudah digunakan. Pilih username lain.`,
      };
    }
  }

  if (isGuru) {
    const dupGuruNama = existingGurus.find(
      (g) => String(g.nama_guru ?? "").trim().toLowerCase() === cleanNama.toLowerCase()
    );
    if (dupGuruNama) {
      return {
        synced: false,
        errorMessage: `Guru dengan nama "${cleanNama}" sudah terdaftar di Data Guru.`,
      };
    }
    if (cleanNip && cleanNip !== "-") {
      const normNip = cleanNip.replace(/\s+/g, "");
      const dupNip = existingGurus.find(
        (g) => readUkgValue(g).replace(/\s+/g, "") === normNip
      );
      if (dupNip) {
        return {
          synced: false,
          errorMessage: `No. UKG "${cleanNip}" sudah dipakai oleh ${String(dupNip.nama_guru ?? "")}.`,
        };
      }
    }
  }

  // 1. Daftarkan kredensial ke Supabase Auth tanpa memutus sesi Operator
  const authRes = await registerSupabaseAuthUserIsolated(
    cleanEmail,
    cleanPassword,
    { nama: cleanNama, peran: payload.peran }
  );
  if (authRes.errorMessage) {
    return { synced: false, errorMessage: authRes.errorMessage };
  }

  // 2. Simpan ke tabel public.pengguna
  const { data: userRow, error: userErr } = await ctx.supabase
    .from("pengguna")
    .insert({
      auth_user_id: authRes.authUserId ?? null,
      username: finalUsername,
      email: cleanEmail,
      password: encodeAuthPlaceholderWithName(cleanNama),
      peran: payload.peran,
      status_aktif: true,
    })
    .select("id_pengguna")
    .single();

  if (userErr || !userRow) {
    return { synced: false, errorMessage: friendlyDbError(userErr?.message) };
  }

  // 3. Jika peran adalah Guru, otomatis buat profil di public.guru & hubungkan kelas bila dipilih
  if (isGuru) {
    const { data: guruRow, error: guruErr } = await ctx.supabase
      .from("guru")
      .insert({
        id_pengguna: userRow.id_pengguna,
        [ukgCol]: cleanNip || `UKG-${Date.now().toString().slice(-6)}`,
        nama_guru: cleanNama,
        no_telepon: payload.noTelepon?.trim() || "-",
      })
      .select("id_guru")
      .single();

    if (guruErr) {
      return { synced: false, errorMessage: friendlyDbError(guruErr.message) };
    }

    if (guruRow?.id_guru && payload.kelasAwal?.trim()) {
      const idKelas = await ensureKelasIdByName(ctx, payload.kelasAwal.trim());
      await syncGuruKelasListInSupabase(ctx.supabase, guruRow.id_guru, [
        idKelas,
      ]);
    }
  }

  await recordAuditLogInSupabase(ctx, {
    aksi: "pengguna.create",
    entitas: "pengguna",
    entitasId: String(userRow.id_pengguna),
    ringkasan: `Mendaftarkan akun "${cleanNama}" (${payload.peran})`,
    metadata: { peran: payload.peran, username: cleanUsername },
  });

  return {
    id: userRow.id_pengguna,
    synced: true,
    needsEmailConfirm: Boolean(authRes.needsEmailConfirm),
  };
}

export async function deletePenggunaInSupabase(
  idPengguna: number
): Promise<{ deleted: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { deleted: false, errorMessage: getSessionErrorMessage() };

  const { data: allUsers } = await ctx.supabase
    .from("pengguna")
    .select("id_pengguna, auth_user_id, email, peran, status_aktif");

  const target = (allUsers ?? []).find((u) => u.id_pengguna === idPengguna);
  if (!target) {
    return { deleted: false, errorMessage: "Akun pengguna tidak ditemukan." };
  }

  if (
    target.email &&
    ctx.userEmail &&
    target.email.toLowerCase() === ctx.userEmail.toLowerCase()
  ) {
    return {
      deleted: false,
      errorMessage:
        "Anda tidak dapat menghapus akun Operator yang sedang Anda gunakan saat ini.",
    };
  }

  if (target.peran === "operator" && target.status_aktif) {
    const activeOperators = (allUsers ?? []).filter(
      (u) => u.peran === "operator" && u.status_aktif
    ).length;
    if (activeOperators <= 1) {
      return {
        deleted: false,
        errorMessage: "Operator aktif terakhir tidak dapat dihapus.",
      };
    }
  }

  // Jika pengguna ini juga memiliki profil guru, bersihkan relasi guru secara aman dulu
  const { data: guruRow } = await ctx.supabase
    .from("guru")
    .select("id_guru")
    .eq("id_pengguna", idPengguna)
    .maybeSingle();

  if (guruRow?.id_guru) {
    const guruDel = await deleteGuruInSupabase(guruRow.id_guru);
    if (!guruDel.deleted) {
      return { deleted: false, errorMessage: guruDel.errorMessage };
    }
  }

  const { error } = await ctx.supabase
    .from("pengguna")
    .delete()
    .eq("id_pengguna", idPengguna);

  if (error) {
    return { deleted: false, errorMessage: friendlyDbError(error.message) };
  }

  // Cabut akun di auth.users lewat Admin API server jika SUPABASE_SERVICE_ROLE_KEY aktif
  if (target.auth_user_id && typeof window !== "undefined") {
    await fetch("/api/admin/delete-auth-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ authUserId: target.auth_user_id }),
    }).catch(() => {});
  }

  await recordAuditLogInSupabase(ctx, {
    aksi: "pengguna.delete",
    entitas: "pengguna",
    entitasId: String(idPengguna),
    ringkasan: `Menghapus akun pengguna ID ${idPengguna} (${target.peran})`,
    metadata: { peran: target.peran, email: target.email },
  });
  return { deleted: true };
}

export async function updatePenggunaInSupabase(
  idPengguna: number,
  payload: {
    nama: string;
    username: string;
    peran: PenggunaCmsItem["peran"];
    statusAktif: boolean;
  }
): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanUsername = payload.username
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
  const cleanNama = payload.nama.trim();

  if (!cleanUsername || !cleanNama) {
    return {
      synced: false,
      errorMessage: "Nama pengguna dan username wajib diisi.",
    };
  }

  const { data: allUsers } = await ctx.supabase
    .from("pengguna")
    .select("id_pengguna, username, peran, status_aktif");

  const dupUser = (allUsers ?? []).find(
    (u) =>
      u.id_pengguna !== idPengguna &&
      u.username.trim().toLowerCase() === cleanUsername
  );
  if (dupUser) {
    return {
      synced: false,
      errorMessage: `Username "${cleanUsername}" sudah digunakan oleh akun lain.`,
    };
  }

  const targetCurrent = (allUsers ?? []).find(
    (u) => u.id_pengguna === idPengguna
  );
  if (
    targetCurrent?.peran === "operator" &&
    targetCurrent.status_aktif &&
    (payload.peran !== "operator" || !payload.statusAktif)
  ) {
    const otherActiveOperators = (allUsers ?? []).filter(
      (u) =>
        u.id_pengguna !== idPengguna &&
        u.peran === "operator" &&
        u.status_aktif
    ).length;
    if (otherActiveOperators === 0) {
      return {
        synced: false,
        errorMessage:
          "Operator aktif terakhir tidak boleh diubah perannya atau dinonaktifkan.",
      };
    }
  }

  const { error: userErr } = await ctx.supabase
    .from("pengguna")
    .update({
      username: cleanUsername,
      peran: payload.peran,
      status_aktif: payload.statusAktif,
      password: encodeAuthPlaceholderWithName(cleanNama),
    })
    .eq("id_pengguna", idPengguna);

  if (userErr) {
    return { synced: false, errorMessage: friendlyDbError(userErr.message) };
  }

  // Sinkronkan nama ke tabel guru apabila akun terhubung / berperan guru
  const { data: guruRow } = await ctx.supabase
    .from("guru")
    .select("id_guru")
    .eq("id_pengguna", idPengguna)
    .maybeSingle();

  if (guruRow?.id_guru) {
    await ctx.supabase
      .from("guru")
      .update({ nama_guru: cleanNama })
      .eq("id_guru", guruRow.id_guru);
  } else if (payload.peran === "guru") {
    const ukgCol = await resolveGuruUkgColumn(ctx.supabase);
    await ctx.supabase.from("guru").insert({
      id_pengguna: idPengguna,
      [ukgCol]: `UKG-${Date.now().toString().slice(-6)}`,
      nama_guru: cleanNama,
      no_telepon: "-",
    });
  }

  await recordAuditLogInSupabase(ctx, {
    aksi: "pengguna.update",
    entitas: "pengguna",
    entitasId: String(idPengguna),
    ringkasan: `Memperbarui akun "${cleanNama}" (${payload.peran}, aktif=${payload.statusAktif})`,
    metadata: { peran: payload.peran, statusAktif: payload.statusAktif },
  });

  return { synced: true };
}

export async function togglePenggunaStatusInSupabase(
  idPengguna: number,
  statusAktif: boolean
): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const { error } = await ctx.supabase
    .from("pengguna")
    .update({ status_aktif: statusAktif })
    .eq("id_pengguna", idPengguna);
  if (!error) {
    await recordAuditLogInSupabase(ctx, {
      aksi: "pengguna.toggle_status",
      entitas: "pengguna",
      entitasId: String(idPengguna),
      ringkasan: `${statusAktif ? "Mengaktifkan" : "Menonaktifkan"} akun pengguna ID ${idPengguna}`,
      metadata: { statusAktif },
    });
  }
  return !error;
}

export async function sendResetPasswordEmail(
  email: string
): Promise<{ ok: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { ok: false, errorMessage: getSessionErrorMessage() };
  const redirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/akun/ubah-sandi`
      : undefined;
  const { error } = await ctx.supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  if (error) {
    return { ok: false, errorMessage: error.message };
  }
  return { ok: true };
}

// ============================================================================
// KEPALA PAUD REKAPITULASI, PENGINGAT & RIWAYAT SEMESTER TERDAHULU
// ============================================================================

export async function fetchKepalaRekapitulasiFromSupabase(
  semester: "1" | "2" = "1"
): Promise<{
  kelasList: { namaKelas: string; jumlahAnak: number }[];
  aspekSummaryByKelas: Record<
    string,
    { aspek: string; bshCount: number; total: number }[]
  >;
  hasPeriodeData: boolean;
}> {
  const ctx = await getActiveContext();
  if (!ctx) {
    return { kelasList: [], aspekSummaryByKelas: {}, hasPeriodeData: false };
  }

  const { data: targetPeriods } = await ctx.supabase
    .from("periode_penilaian")
    .select("id_periode")
    .eq("semester", semester);

  const periodeIds = (targetPeriods ?? []).map((p) => p.id_periode);

  const [
    { data: kelasRows },
    { data: anakRows },
    { data: aspekRows },
    { data: kegRows },
    { data: obsRows },
  ] = await Promise.all([
    ctx.supabase
      .from("kelas")
      .select("id_kelas, nama_kelas")
      .order("id_kelas", { ascending: true }),
    ctx.supabase.from("anak").select("id_anak, id_kelas"),
    ctx.supabase
      .from("aspek_perkembangan")
      .select("id_aspek, nama_aspek")
      .order("id_aspek", { ascending: true }),
    periodeIds.length > 0
      ? ctx.supabase
          .from("kegiatan_pembelajaran")
          .select("id_kegiatan")
          .in("id_periode", periodeIds)
      : Promise.resolve({ data: [] as { id_kegiatan: number }[] }),
    ctx.supabase
      .from("observasi")
      .select("capaian, indikator(id_aspek), peserta_kegiatan(id_anak, id_kegiatan)"),
  ]);

  const allowedKegiatanIds = new Set(
    (kegRows ?? []).map((k) => k.id_kegiatan)
  );
  const filteredObs = (obsRows ?? []).filter((o) => {
    const pObj = o.peserta_kegiatan as unknown as {
      id_kegiatan?: number;
    } | null;
    return pObj?.id_kegiatan ? allowedKegiatanIds.has(pObj.id_kegiatan) : false;
  });

  const kelasList = (kelasRows ?? []).map((k) => ({
    namaKelas: k.nama_kelas,
    jumlahAnak: (anakRows ?? []).filter((a) => a.id_kelas === k.id_kelas).length,
  }));

  const aspekSummaryByKelas: Record<
    string,
    { aspek: string; bshCount: number; total: number }[]
  > = {};

  for (const k of kelasRows ?? []) {
    const anakIdsInKelas = new Set(
      (anakRows ?? [])
        .filter((a) => a.id_kelas === k.id_kelas)
        .map((a) => a.id_anak)
    );
    const total = anakIdsInKelas.size;

    aspekSummaryByKelas[k.nama_kelas] = (aspekRows ?? []).map((asp) => {
      const bshAnakIds = new Set<number>();
      for (const o of filteredObs) {
        const indObj = o.indikator as unknown as { id_aspek?: number } | null;
        const pObj = o.peserta_kegiatan as unknown as { id_anak?: number } | null;
        if (
          indObj?.id_aspek === asp.id_aspek &&
          pObj?.id_anak &&
          anakIdsInKelas.has(pObj.id_anak) &&
          (o.capaian === "BSH" || o.capaian === "BSB")
        ) {
          bshAnakIds.add(pObj.id_anak);
        }
      }
      return {
        aspek: asp.nama_aspek,
        bshCount: bshAnakIds.size,
        total,
      };
    });
  }

  return {
    kelasList,
    aspekSummaryByKelas,
    hasPeriodeData: filteredObs.length > 0,
  };
}

export async function fetchSemesterHistoryFromSupabase(
  selectedPeriodeId?: number
): Promise<{
  activePeriode: PeriodeCmsItem | null;
  pastPeriods: PeriodeCmsItem[];
  resolvedPeriodeId: number | null;
  rows: SemesterHistoryRow[];
}> {
  const ctx = await getActiveContext();
  if (!ctx) {
    return {
      activePeriode: null,
      pastPeriods: [],
      resolvedPeriodeId: null,
      rows: [],
    };
  }

  const { data: allPerRows } = await ctx.supabase
    .from("periode_penilaian")
    .select(
      "id_periode, tahun_ajaran, semester, tanggal_mulai, tanggal_selesai, status"
    )
    .order("tahun_ajaran", { ascending: false })
    .order("semester", { ascending: false });

  const allPeriods: PeriodeCmsItem[] = (allPerRows ?? []).map((p) => ({
    id: p.id_periode,
    tahunAjaran: p.tahun_ajaran,
    semester: p.semester === "2" ? "2" : "1",
    tanggalMulai: p.tanggal_mulai,
    tanggalSelesai: p.tanggal_selesai,
    status: p.status === "selesai" ? "selesai" : "aktif",
  }));

  const activePeriode =
    allPeriods.find((p) => p.status === "aktif") ?? allPeriods[0] ?? null;
  const pastPeriods = allPeriods.filter((p) => p.id !== activePeriode?.id);

  const targetPeriode =
    pastPeriods.find((p) => p.id === selectedPeriodeId) ??
    pastPeriods[0] ??
    null;

  if (!targetPeriode) {
    return {
      activePeriode,
      pastPeriods,
      resolvedPeriodeId: null,
      rows: [],
    };
  }

  const [nisnCol, hasBiodata] = await Promise.all([
    resolveAnakNisnColumn(ctx.supabase),
    resolveAnakHasBiodataLengkap(ctx.supabase),
  ]);
  const [
    { data: anakRows },
    { data: kelasRows },
    relations,
    { data: raporRows },
    { data: kegRows },
    { data: obsRows },
    { data: kryRows },
  ] = await Promise.all([
    ctx.supabase
      .from("anak")
      .select(
        `id_anak, id_kelas, ${nisnCol}, nama_anak, jenis_kelamin, tanggal_lahir, nama_orang_tua, no_telepon_orang_tua, alamat${hasBiodata ? ANAK_BIODATA_EXTRA_COLS : ""}`
      )
      .order("nama_anak", { ascending: true }),
    ctx.supabase.from("kelas").select("id_kelas, nama_kelas"),
    loadKelasGuruRelations(ctx.supabase),
    ctx.supabase
      .from("rapor_naratif")
      .select(
        "id_rapor, id_anak, status, catatan_kepala, tanggal_disetujui, detail_rapor(narasi_akhir, aspek_perkembangan(nama_aspek))"
      )
      .eq("id_periode", targetPeriode.id),
    ctx.supabase
      .from("kegiatan_pembelajaran")
      .select("id_kegiatan, peserta_kegiatan(id_peserta, id_anak)")
      .eq("id_periode", targetPeriode.id),
    ctx.supabase.from("observasi").select("id_observasi, id_peserta, capaian"),
    ctx.supabase.from("hasil_karya").select("id_karya, id_peserta"),
  ]);

  const kelasMap = new Map<number, { namaKelas: string; waliKelas: string }>();
  for (const k of kelasRows ?? []) {
    const gIds = relations.guruIdsByKelas.get(k.id_kelas) ?? [];
    const gNames = gIds
      .map((gid) => relations.guruNamesById.get(gid))
      .filter((n): n is string => Boolean(n));
    kelasMap.set(k.id_kelas, {
      namaKelas: k.nama_kelas,
      waliKelas: gNames.length > 0 ? gNames.join(", ") : "Belum ditentukan",
    });
  }

  // Hitung kegiatan, observasi, dan karya per anak khusus di periode terpilih
  const kegiatanCountByAnak = new Map<number, number>();
  const pesertaToAnak = new Map<number, number>();
  for (const keg of kegRows ?? []) {
    const pArr =
      (keg.peserta_kegiatan as unknown as {
        id_peserta: number;
        id_anak: number;
      }[]) ?? [];
    for (const p of pArr) {
      pesertaToAnak.set(p.id_peserta, p.id_anak);
      kegiatanCountByAnak.set(
        p.id_anak,
        (kegiatanCountByAnak.get(p.id_anak) ?? 0) + 1
      );
    }
  }

  const obsCountByAnak = new Map<number, number>();
  for (const o of obsRows ?? []) {
    const idAnak = pesertaToAnak.get(o.id_peserta);
    if (idAnak) {
      obsCountByAnak.set(idAnak, (obsCountByAnak.get(idAnak) ?? 0) + 1);
    }
  }

  const kryCountByAnak = new Map<number, number>();
  for (const kr of kryRows ?? []) {
    const idAnak = pesertaToAnak.get(kr.id_peserta);
    if (idAnak) {
      kryCountByAnak.set(idAnak, (kryCountByAnak.get(idAnak) ?? 0) + 1);
    }
  }

  const raporByAnak = new Map<number, NonNullable<typeof raporRows>[number]>();
  for (const r of raporRows ?? []) {
    raporByAnak.set(r.id_anak, r);
  }

  // Tampilkan hanya anak yang memiliki rekam jejak (rapor atau kegiatan) di periode terdahulu ini
  const recordedAnakIds = new Set<number>([
    ...Array.from(raporByAnak.keys()),
    ...Array.from(kegiatanCountByAnak.keys()),
  ]);

  const typedAnakRows = (anakRows ?? []) as unknown as Record<string, unknown>[];
  const rows: SemesterHistoryRow[] = typedAnakRows
    .filter((rec) => recordedAnakIds.has(Number(rec.id_anak)))
    .map((rec) => {
      const idAnakNum = Number(rec.id_anak);
      const idKelasNum = Number(rec.id_kelas);
      const kInfo = kelasMap.get(idKelasNum) ?? {
        namaKelas: "Kelas A",
        waliKelas: "Belum ditentukan",
      };
      const rap = raporByAnak.get(idAnakNum);
      const statusRapor: SemesterHistoryRow["statusRapor"] =
        rap?.status === "disetujui"
          ? "Disetujui"
          : rap?.status === "diajukan"
            ? "Diajukan"
            : rap?.status === "draf"
              ? "Draf"
              : "Belum";

      const detailAspek =
        (
          rap?.detail_rapor as unknown as
            | {
                narasi_akhir?: string;
                aspek_perkembangan?: { nama_aspek?: string };
              }[]
            | null
        )?.map((d) => ({
          aspek: d.aspek_perkembangan?.nama_aspek ?? "Aspek",
          capaian: "BSH",
          narasi: d.narasi_akhir ?? "",
        })) ?? [];

      return {
        idAnak: idAnakNum,
        nomorInduk: readNisnValue(rec),
        namaAnak: String(rec.nama_anak ?? ""),
        namaPanggilan: rec.nama_panggilan ? String(rec.nama_panggilan) : "",
        jenisKelamin: normalizeJenisKelamin(String(rec.jenis_kelamin ?? "")),
        tempatLahir: rec.tempat_lahir ? String(rec.tempat_lahir) : "",
        tanggalLahir: String(rec.tanggal_lahir ?? ""),
        agama: rec.agama ? String(rec.agama) : "Islam",
        anakKe: rec.anak_ke ? String(rec.anak_ke) : "",
        kelas: kInfo.namaKelas,
        waliKelas: kInfo.waliKelas,
        namaOrangTua: String(rec.nama_orang_tua ?? ""),
        noTeleponOrtu: rec.no_telepon_orang_tua
          ? String(rec.no_telepon_orang_tua)
          : "-",
        pekerjaanAyah: rec.pekerjaan_ayah ? String(rec.pekerjaan_ayah) : "",
        pekerjaanIbu: rec.pekerjaan_ibu ? String(rec.pekerjaan_ibu) : "",
        alamat: rec.alamat ? String(rec.alamat) : "",
        idPeriode: targetPeriode.id,
        tahunAjaran: targetPeriode.tahunAjaran,
        semester: targetPeriode.semester,
        idRapor: rap?.id_rapor,
        statusRapor,
        tanggalDisetujui: rap?.tanggal_disetujui
          ? new Date(rap.tanggal_disetujui).toLocaleDateString("id-ID", {
              timeZone: "Asia/Jakarta",
            })
          : "",
        catatanKepala: rap?.catatan_kepala ?? "",
        kegiatanCount: kegiatanCountByAnak.get(idAnakNum) ?? 0,
        observasiCount: obsCountByAnak.get(idAnakNum) ?? 0,
        karyaCount: kryCountByAnak.get(idAnakNum) ?? 0,
        detailAspek,
      };
    });

  return {
    activePeriode,
    pastPeriods,
    resolvedPeriodeId: targetPeriode.id,
    rows,
  };
}

export async function createPastPeriodeArchiveInSupabase(payload: {
  tahunAjaran: string;
  semester: "1" | "2";
  tanggalMulai: string;
  tanggalSelesai: string;
  copyActiveStudentsAsArchive: boolean;
}): Promise<{ idPeriode?: number; synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const cleanTahun = payload.tahunAjaran.trim();
  if (!cleanTahun || !payload.tanggalMulai || !payload.tanggalSelesai) {
    return {
      synced: false,
      errorMessage: "Tahun ajaran, tanggal mulai, dan tanggal selesai wajib diisi.",
    };
  }
  if (payload.tanggalSelesai < payload.tanggalMulai) {
    return {
      synced: false,
      errorMessage: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
    };
  }

  const { data: perRow, error: perErr } = await ctx.supabase
    .from("periode_penilaian")
    .upsert(
      {
        tahun_ajaran: cleanTahun,
        semester: payload.semester,
        tanggal_mulai: payload.tanggalMulai,
        tanggal_selesai: payload.tanggalSelesai,
        status: "selesai",
      },
      { onConflict: "tahun_ajaran,semester" }
    )
    .select("id_periode")
    .single();

  if (perErr || !perRow) {
    return { synced: false, errorMessage: friendlyDbError(perErr?.message) };
  }

  if (payload.copyActiveStudentsAsArchive) {
    const [{ data: anakRows }, { data: aspekRows }, { data: templatRows }] =
      await Promise.all([
        ctx.supabase.from("anak").select("id_anak, nama_anak"),
        ctx.supabase
          .from("aspek_perkembangan")
          .select("id_aspek, nama_aspek")
          .order("id_aspek", { ascending: true }),
        ctx.supabase
          .from("templat_narasi")
          .select("id_aspek, capaian, kalimat_templat"),
      ]);

    for (const anak of anakRows ?? []) {
      const { data: rapRow } = await ctx.supabase
        .from("rapor_naratif")
        .upsert(
          {
            id_anak: anak.id_anak,
            id_periode: perRow.id_periode,
            status: "disetujui",
            tanggal_disetujui: `${payload.tanggalSelesai}T10:00:00+07:00`,
          },
          { onConflict: "id_anak,id_periode" }
        )
        .select("id_rapor")
        .maybeSingle();

      if (rapRow?.id_rapor && aspekRows && aspekRows.length > 0) {
        const detailPayload = aspekRows.map((asp) => {
          const tpl =
            (templatRows ?? []).find(
              (t) => t.id_aspek === asp.id_aspek && t.capaian === "BSH"
            )?.kalimat_templat ??
            `{nama_anak} menunjukkan perkembangan sesuai harapan pada aspek ${asp.nama_aspek}.`;
          const sentence = tpl.replace(/\{nama_anak\}/g, anak.nama_anak);
          return {
            id_rapor: rapRow.id_rapor,
            id_aspek: asp.id_aspek,
            narasi_draf: sentence,
            narasi_akhir: sentence,
          };
        });
        await ctx.supabase
          .from("detail_rapor")
          .upsert(detailPayload, { onConflict: "id_rapor,id_aspek" });
      }
    }
  }

  return { idPeriode: perRow.id_periode, synced: true };
}

export async function updateHistoricalRaporInSupabase(payload: {
  idAnak: number;
  idPeriode: number;
  status: "draf" | "diajukan" | "disetujui";
  catatanKepala: string;
}): Promise<{ synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  const { error } = await ctx.supabase.from("rapor_naratif").upsert(
    {
      id_anak: payload.idAnak,
      id_periode: payload.idPeriode,
      status: payload.status,
      catatan_kepala: payload.catatanKepala.trim() || null,
      tanggal_disetujui:
        payload.status === "disetujui" ? new Date().toISOString() : null,
    },
    { onConflict: "id_anak,id_periode" }
  );

  if (error) {
    return { synced: false, errorMessage: friendlyDbError(error.message) };
  }
  return { synced: true };
}

export async function deleteHistoricalRaporInSupabase(
  idAnak: number,
  idPeriode: number
): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const { error } = await ctx.supabase
    .from("rapor_naratif")
    .delete()
    .eq("id_anak", idAnak)
    .eq("id_periode", idPeriode);
  return !error;
}

export async function fetchRaporByPeriodeForPdfFromSupabase(
  idAnak: number,
  idPeriode?: number | null
): Promise<{
  tahunAjaran: string;
  semester: "1" | "2";
  status: RaporStatus;
  tanggalDisetujui?: string;
  detailAspek: RaporAspekNarasi[];
} | null> {
  const ctx = await getActiveContext();
  if (!ctx) return null;

  const targetPeriodeId = idPeriode || ctx.idPeriode;
  const [{ data: perRow }, { data: rapRow }] = await Promise.all([
    ctx.supabase
      .from("periode_penilaian")
      .select("tahun_ajaran, semester")
      .eq("id_periode", targetPeriodeId)
      .maybeSingle(),
    ctx.supabase
      .from("rapor_naratif")
      .select(
        "status, catatan_kepala, tanggal_disetujui, detail_rapor(narasi_akhir, aspek_perkembangan(nama_aspek))"
      )
      .eq("id_anak", idAnak)
      .eq("id_periode", targetPeriodeId)
      .maybeSingle(),
  ]);

  if (!perRow && !rapRow) return null;

  const status: RaporStatus = rapRow
    ? rapRow.status === "disetujui"
      ? "disetujui"
      : rapRow.status === "diajukan"
        ? "diajukan"
        : rapRow.catatan_kepala
          ? "revisi"
          : "draf"
    : "draf";

  const detailAspek: RaporAspekNarasi[] =
    (
      rapRow?.detail_rapor as unknown as
        | {
            narasi_akhir?: string;
            aspek_perkembangan?: { nama_aspek?: string };
          }[]
        | null
    )?.map((d) => ({
      aspek: d.aspek_perkembangan?.nama_aspek ?? "Aspek",
      capaian: "BSH",
      narasi: d.narasi_akhir ?? "",
    })) ?? [];

  return {
    tahunAjaran: perRow?.tahun_ajaran ?? "2026/2027",
    semester: perRow?.semester === "2" ? "2" : "1",
    status,
    tanggalDisetujui: rapRow?.tanggal_disetujui
      ? new Date(rapRow.tanggal_disetujui).toLocaleDateString("id-ID", {
          timeZone: "Asia/Jakarta",
        })
      : undefined,
    detailAspek,
  };
}

export async function uploadSignatureAndBulkSignRapor(
  file: File | null,
  anakIds: number[]
): Promise<{ synced: boolean; signedUrl?: string; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: getSessionErrorMessage() };

  let signedUrl: string | undefined;
  if (file) {
    const rawExt = (file.name.split(".").pop() ?? "png").toLowerCase();
    const ext = /^[a-z0-9]+$/.test(rawExt) ? rawExt : "png";
    const randSuffix = Math.random().toString(36).slice(2, 8);
    const path = `kepala/ttd-kepala-${Date.now()}-${randSuffix}.${ext}`;

    // Utamakan bucket private khusus `ttd-resmi` agar TTD tidak bisa diakses publik
    const primaryUp = await ctx.supabase.storage
      .from("ttd-resmi")
      .upload(path, file, { upsert: false });

    if (!primaryUp.error) {
      const { data: signed } = await ctx.supabase.storage
        .from("ttd-resmi")
        .createSignedUrl(path, 60 * 60 * 24);
      signedUrl = signed?.signedUrl;
    } else {
      // Fallback aman dengan path acak bila bucket `ttd-resmi` belum dimigrasikan
      const fallbackUp = await ctx.supabase.storage
        .from("hasil-karya")
        .upload(path, file, { upsert: false });
      if (!fallbackUp.error) {
        const { data: signed } = await ctx.supabase.storage
          .from("hasil-karya")
          .createSignedUrl(path, 60 * 60 * 24);
        signedUrl = signed?.signedUrl;
      }
    }
  }

  for (const idAnak of anakIds) {
    const { error } = await ctx.supabase.from("rapor_naratif").upsert(
      {
        id_anak: idAnak,
        id_periode: ctx.idPeriode,
        status: "disetujui",
        tanggal_disetujui: new Date().toISOString(),
      },
      { onConflict: "id_anak,id_periode" }
    );
    if (error) {
      return { synced: false, errorMessage: friendlyDbError(error.message) };
    }
  }

  await recordAuditLogInSupabase(ctx, {
    aksi: "rapor.bulk_sign",
    entitas: "rapor_naratif",
    entitasId: anakIds.join(","),
    ringkasan: `Menandatangani & menyetujui ${anakIds.length} rapor anak`,
    metadata: { jumlahAnak: anakIds.length, uploadTtdBaru: Boolean(file) },
  });

  return { synced: true, signedUrl };
}

// ============================================================================
// PORTOFOLIO HASIL KARYA ANAK (CMS KEPALA PAUD, OPERATOR & HALAMAN ORANG TUA)
// ============================================================================

export interface PortofolioKaryaDetailItem {
  id: string;
  anakId: number;
  judulKarya: string;
  namaFile: string;
  isPdf: boolean;
  fileUrl?: string;
  keterangan: string;
  tanggalLabel: string;
  judulKegiatan: string;
  temaKegiatan: string;
  semester: "1" | "2";
  tahunAjaran: string;
}

export async function fetchKaryaCountsByAnakFromSupabase(): Promise<
  Record<number, number>
> {
  const counts: Record<number, number> = {};
  const ctx = await getActiveContext();
  if (!ctx) {
    for (const item of loadKaryaList()) {
      counts[item.anakId] = (counts[item.anakId] ?? 0) + 1;
    }
    return counts;
  }

  const { data } = await ctx.supabase
    .from("hasil_karya")
    .select("id_karya, peserta_kegiatan(id_anak)");

  for (const row of data ?? []) {
    const pObj = row.peserta_kegiatan as unknown as { id_anak?: number } | null;
    const aid = pObj?.id_anak ?? 0;
    if (aid > 0) {
      counts[aid] = (counts[aid] ?? 0) + 1;
    }
  }
  return counts;
}

export async function fetchPortofolioKaryaAnakFromSupabase(
  anakId: number
): Promise<PortofolioKaryaDetailItem[]> {
  const ctx = await getActiveContext();
  const localFallback = loadKaryaList()
    .filter((k) => k.anakId === anakId)
    .map<PortofolioKaryaDetailItem>((k) => ({
      id: k.id,
      anakId: k.anakId,
      judulKarya: k.judulKarya,
      namaFile: k.namaFile,
      isPdf: k.namaFile.toLowerCase().endsWith(".pdf"),
      fileUrl: k.previewUrl,
      keterangan: k.keterangan,
      tanggalLabel: k.tanggalLabel,
      judulKegiatan: "Dokumentasi Karya Kelas",
      temaKegiatan: k.aspek,
      semester: "1",
      tahunAjaran: "2026/2027",
    }));

  if (!ctx) return localFallback;

  const { data, error } = await ctx.supabase
    .from("hasil_karya")
    .select(
      "id_karya, judul_karya, file_dokumentasi, keterangan, tanggal_unggah, peserta_kegiatan!inner(id_anak, kegiatan_pembelajaran(judul_kegiatan, tema, periode_penilaian(semester, tahun_ajaran)))"
    )
    .eq("peserta_kegiatan.id_anak", anakId)
    .order("id_karya", { ascending: false });

  if (error || !data) {
    return localFallback;
  }

  const items = await Promise.all(
    data.map(async (row): Promise<PortofolioKaryaDetailItem> => {
      const pkObj = row.peserta_kegiatan as unknown as {
        id_anak?: number;
        kegiatan_pembelajaran?: {
          judul_kegiatan?: string;
          tema?: string;
          periode_penilaian?: {
            semester?: string;
            tahun_ajaran?: string;
          };
        };
      } | null;

      const kegObj = pkObj?.kegiatan_pembelajaran;
      const perObj = kegObj?.periode_penilaian;

      let fileUrl: string | undefined;
      const docPath = row.file_dokumentasi ?? "";
      if (docPath.includes("/")) {
        const { data: signed } = await ctx.supabase.storage
          .from("hasil-karya")
          .createSignedUrl(docPath, 60 * 60 * 24 * 3);
        if (signed?.signedUrl) {
          fileUrl = signed.signedUrl;
        } else {
          const { data: pub } = ctx.supabase.storage
            .from("hasil-karya")
            .getPublicUrl(docPath);
          fileUrl = pub?.publicUrl;
        }
      }

      const namaFile = docPath.split("/").pop() || docPath || "karya.jpg";
      const isPdf = namaFile.toLowerCase().endsWith(".pdf");
      const tanggalLabel = row.tanggal_unggah
        ? new Date(row.tanggal_unggah).toLocaleDateString("id-ID", {
            timeZone: "Asia/Jakarta",
            day: "numeric",
            month: "long",
            year: "numeric",
          })
        : getWibIsoDate();

      return {
        id: `sb-kry-${row.id_karya}`,
        anakId,
        judulKarya: row.judul_karya,
        namaFile,
        isPdf,
        fileUrl,
        keterangan: row.keterangan ?? "",
        tanggalLabel,
        judulKegiatan: kegObj?.judul_kegiatan ?? "Kegiatan Kreatif PAUD",
        temaKegiatan: kegObj?.tema ?? "Hasil Karya Anak",
        semester: perObj?.semester === "2" ? "2" : "1",
        tahunAjaran: perObj?.tahun_ajaran ?? "2026/2027",
      };
    })
  );

  return items;
}

export interface PublicPortofolioHeader {
  found: boolean;
  namaPanggilan: string;
  namaKelas: string;
  totalKarya: number;
  sqlNotInstalledYet?: boolean;
}

let cachedHasShareTokenCol: boolean | null = null;

export async function fetchAnakShareTokenFromSupabase(
  anakId: number
): Promise<string | null> {
  if (!anakId || Number.isNaN(anakId) || cachedHasShareTokenCol === false) {
    return null;
  }
  const ctx = await getActiveContext();
  if (!ctx) return null;

  const { data, error } = await ctx.supabase
    .from("anak")
    .select("share_token")
    .eq("id_anak", anakId)
    .maybeSingle();

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("share_token") && msg.includes("does not exist")) {
      cachedHasShareTokenCol = false;
    }
    return null;
  }
  cachedHasShareTokenCol = true;
  const token = (data as { share_token?: string | null } | null)?.share_token;
  return typeof token === "string" && token.trim() ? token.trim() : null;
}

const PORTOFOLIO_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchPublicPortofolioHeader(
  identifier: number | string
): Promise<PublicPortofolioHeader> {
  if (!isSupabaseConfigured()) {
    return {
      found: false,
      namaPanggilan: "Siswa",
      namaKelas: "PAUD Gembira",
      totalKarya: 0,
    };
  }
  const supabase = createClient();
  if (!supabase) {
    return {
      found: false,
      namaPanggilan: "Siswa",
      namaKelas: "PAUD Gembira",
      totalKarya: 0,
    };
  }

  const raw = String(identifier).trim();
  const isUuid = PORTOFOLIO_UUID_REGEX.test(raw);
  const numericId = !isUuid ? Number(raw) : NaN;

  const { data, error } = isUuid
    ? await supabase.rpc("get_portofolio_anak_header_by_token", {
        p_token: raw,
      })
    : await supabase.rpc("get_portofolio_anak_header", {
        p_id_anak: numericId,
      });

  if (!error && data && typeof data === "object") {
    const parsed = data as {
      found?: boolean;
      nama_panggilan?: string;
      nama_kelas?: string;
      total_karya?: number;
    };
    if (!parsed.found) {
      return {
        found: false,
        namaPanggilan: "",
        namaKelas: "",
        totalKarya: 0,
      };
    }
    return {
      found: true,
      namaPanggilan: parsed.nama_panggilan ?? "Ananda",
      namaKelas: parsed.nama_kelas ?? "PAUD Gembira RW 06",
      totalKarya: parsed.total_karya ?? 0,
    };
  }

  // Fallback apabila diakses dari sesi aktif (Guru/Operator/Kepala) sebelum SQL RPC dijalankan
  if (!isUuid && Number.isInteger(numericId) && numericId > 0) {
    const { data: authAnak } = await supabase
      .from("anak")
      .select("nama_anak, kelas(nama_kelas)")
      .eq("id_anak", numericId)
      .maybeSingle();

    if (authAnak) {
      const kObj = authAnak.kelas as unknown as { nama_kelas?: string } | null;
      return {
        found: true,
        namaPanggilan: authAnak.nama_anak.trim().split(/\s+/)[0] || authAnak.nama_anak,
        namaKelas: kObj?.nama_kelas ?? "PAUD Gembira RW 06",
        totalKarya: 0,
        sqlNotInstalledYet: Boolean(error),
      };
    }
  }

  return {
    found: true,
    namaPanggilan: "Ananda",
    namaKelas: "PAUD Gembira RW 06",
    totalKarya: 0,
    sqlNotInstalledYet: Boolean(error),
  };
}

export interface VerifiedParentPortofolioResult {
  valid: boolean;
  errorMessage?: string;
  anak?: {
    idAnak: number;
    namaAnak: string;
    nomorInduk: string;
    jenisKelamin: string;
    namaKelas: string;
  };
  karyaList: PortofolioKaryaDetailItem[];
}

export async function verifyPublicPortofolioOrtu(
  identifier: number | string,
  tanggalLahirIso: string
): Promise<VerifiedParentPortofolioResult> {
  if (!isSupabaseConfigured()) {
    return {
      valid: false,
      errorMessage: "Koneksi server Supabase belum dikonfigurasi.",
      karyaList: [],
    };
  }
  const supabase = createClient();
  if (!supabase) {
    return {
      valid: false,
      errorMessage: "Gagal menginisialisasi koneksi server.",
      karyaList: [],
    };
  }

  const rawId = String(identifier).trim();
  const isUuid = PORTOFOLIO_UUID_REGEX.test(rawId);
  const anakId = !isUuid ? Number(rawId) : NaN;

  // Utamakan verifikasi server-side (rate-limited + signed URL berbatas waktu)
  try {
    const resp = await fetch("/api/portofolio/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: rawId,
        tanggalLahir: tanggalLahirIso,
      }),
    });

    const apiData = (await resp.json().catch(() => null)) as
      | VerifiedParentPortofolioResult
      | null;

    if (apiData && typeof apiData.valid === "boolean") {
      if (apiData.valid && apiData.anak) {
        return {
          valid: true,
          anak: {
            ...apiData.anak,
            jenisKelamin: normalizeJenisKelamin(apiData.anak.jenisKelamin),
          },
          karyaList: Array.isArray(apiData.karyaList) ? apiData.karyaList : [],
        };
      }
      if (resp.status === 401 || resp.status === 429 || resp.status === 400) {
        return {
          valid: false,
          errorMessage: apiData.errorMessage,
          karyaList: [],
        };
      }
    }
  } catch {
    // Lanjut ke fallback staf terautentikasi di bawah bila server route tidak tersedia
  }

  if (isUuid || Number.isNaN(anakId) || anakId <= 0) {
    return {
      valid: false,
      errorMessage:
        "Gagal memverifikasi tautan portofolio. Pastikan migrasi SQL terbaru sudah dijalankan.",
      karyaList: [],
    };
  }

  // Fallback jika staf sekolah menguji dari sesi login aktif sebelum menjalankan enable_portofolio_ortu.sql
  const nisnCol = await resolveAnakNisnColumn(supabase);
  const { data: authAnak } = await supabase
    .from("anak")
    .select(
      `id_anak, nama_anak, ${nisnCol}, jenis_kelamin, tanggal_lahir, kelas(nama_kelas)`
    )
    .eq("id_anak", anakId)
    .maybeSingle();

  if (authAnak) {
    const authAnakRec = authAnak as unknown as Record<string, unknown>;
    if (String(authAnakRec.tanggal_lahir ?? "") !== tanggalLahirIso) {
      return {
        valid: false,
        errorMessage:
          "Tanggal lahir belum sesuai dengan data sekolah. Pastikan tanggal, bulan, dan tahun lahir anak sudah benar.",
        karyaList: [],
      };
    }
    const kObj = authAnakRec.kelas as { nama_kelas?: string } | null;
    const karyaList = await fetchPortofolioKaryaAnakFromSupabase(anakId);
    return {
      valid: true,
      anak: {
        idAnak: Number(authAnakRec.id_anak),
        namaAnak: String(authAnakRec.nama_anak ?? ""),
        nomorInduk: readNisnValue(authAnakRec),
        jenisKelamin: normalizeJenisKelamin(
          String(authAnakRec.jenis_kelamin ?? "")
        ),
        namaKelas: kObj?.nama_kelas ?? "PAUD Gembira RW 06",
      },
      karyaList,
    };
  }

  return {
    valid: false,
    errorMessage:
      "Akses portofolio orang tua memerlukan aktivasi fungsi RPC di Supabase (jalankan file supabase/enable_portofolio_ortu.sql di SQL Editor).",
    karyaList: [],
  };
}

// ============================================================================
// SISTEM NOTIFIKASI TERPADU LINTAS PERAN (GURU, KEPALA PAUD, OPERATOR) + DB SYNC
// ============================================================================

export type AppNotificationCategory =
  | "revisi"
  | "disetujui"
  | "diajukan"
  | "karya"
  | "pengingat"
  | "offline";

export interface AppNotificationItem {
  id: string;
  group: "Hari ini" | "Minggu ini";
  title: string;
  subtitle: string;
  detail?: string;
  category: AppNotificationCategory;
  icon: string;
  href: string;
  unread: boolean;
  timeLabel?: string;
}

function shortKeyHash(raw: string): string {
  let h = 0;
  for (let i = 0; i < raw.length; i += 1) {
    h = (h * 31 + raw.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36);
}

function loadLocalReadNotifKeys(userScope: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(`pg_notif_read_v1_${userScope}`);
    const arr = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveLocalReadNotifKeys(userScope: string, keys: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    const trimmed = Array.from(keys).slice(-300);
    window.localStorage.setItem(
      `pg_notif_read_v1_${userScope}`,
      JSON.stringify(trimmed)
    );
  } catch {
    // Abaikan jika storage penuh
  }
}

async function resolveCurrentPenggunaForNotif(ctx: ActiveContext): Promise<{
  idPengguna: number | null;
  peran: "guru" | "kepala_paud" | "operator";
  idGuru: number | null;
}> {
  let { data: row } = await ctx.supabase
    .from("pengguna")
    .select("id_pengguna, peran")
    .eq("auth_user_id", ctx.userId)
    .maybeSingle();

  if (!row && ctx.userEmail) {
    const byEmail = await ctx.supabase
      .from("pengguna")
      .select("id_pengguna, peran")
      .ilike("email", ctx.userEmail)
      .maybeSingle();
    row = byEmail.data;
  }

  const peran =
    row?.peran === "kepala_paud" || row?.peran === "operator"
      ? row.peran
      : "guru";

  let idGuru: number | null = null;
  if (row?.id_pengguna && peran === "guru") {
    const { data: gRow } = await ctx.supabase
      .from("guru")
      .select("id_guru")
      .eq("id_pengguna", row.id_pengguna)
      .maybeSingle();
    idGuru = gRow?.id_guru ?? null;
  }

  return {
    idPengguna: row?.id_pengguna ?? null,
    peran,
    idGuru,
  };
}

export async function markNotificationsReadInSupabase(
  notifKeys: string[],
  roleHint: "guru" | "kepala_paud" | "operator" = "guru"
): Promise<void> {
  const cleanKeys = Array.from(new Set(notifKeys.filter(Boolean)));
  if (cleanKeys.length === 0) return;

  const ctx = await getActiveContext();
  const userScope = ctx?.userEmail || roleHint;
  const localSet = loadLocalReadNotifKeys(userScope);
  for (const k of cleanKeys) {
    localSet.add(k);
  }
  saveLocalReadNotifKeys(userScope, localSet);

  if (ctx) {
    const { idPengguna } = await resolveCurrentPenggunaForNotif(ctx);
    if (idPengguna) {
      const rows = cleanKeys.map((notif_key) => ({
        id_pengguna: idPengguna,
        notif_key,
      }));
      await ctx.supabase
        .from("notifikasi_dibaca")
        .upsert(rows, { onConflict: "id_pengguna,notif_key" });
    }
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("pg-notifikasi-updated"));
  }
}

export async function fetchRoleNotificationsFromSupabase(
  roleOverride?: "guru" | "kepala_paud" | "operator"
): Promise<{
  items: AppNotificationItem[];
  unreadCount: number;
  scopeLabel: string;
}> {
  const ctx = await getActiveContext();
  const todayIso = getWibIsoDate();

  // Jika offline / belum terhubung ke sesi Supabase, fallback untuk Guru dari cache lokal
  if (!ctx) {
    const role = roleOverride ?? "guru";
    const readSet = loadLocalReadNotifKeys(role);
    const pendingSync =
      role === "guru"
        ? await offlineDb.syncQueue
            .where("status")
            .anyOf("pending", "failed")
            .count()
            .catch(() => 0)
        : 0;

    const fallbackItems: AppNotificationItem[] = [];
    if (pendingSync > 0) {
      const key = `guru-offline-${pendingSync}`;
      fallbackItems.push({
        id: key,
        group: "Hari ini",
        title: `${pendingSync} catatan menunggu sinkronisasi`,
        subtitle: "Ketuk untuk mengirim ke server Supabase",
        category: "offline",
        icon: "/icons/cloud-upload.svg",
        href: "/akun/offline",
        unread: !readSet.has(key),
      });
    }
    return {
      items: fallbackItems,
      unreadCount: fallbackItems.filter((i) => i.unread).length,
      scopeLabel: "Mode Lokal",
    };
  }

  const userMeta = await resolveCurrentPenggunaForNotif(ctx);
  const targetRole = roleOverride ?? userMeta.peran;
  const userScope = ctx.userEmail || targetRole;
  const readSet = loadLocalReadNotifKeys(userScope);

  // Tarik daftar notifikasi yang sudah dibaca dari tabel Supabase `notifikasi_dibaca`
  if (userMeta.idPengguna) {
    const { data: dbReadRows, error: dbReadErr } = await ctx.supabase
      .from("notifikasi_dibaca")
      .select("notif_key")
      .eq("id_pengguna", userMeta.idPengguna);

    if (!dbReadErr && dbReadRows) {
      const dbSet = new Set(dbReadRows.map((r) => r.notif_key));
      // Sinkronkan juga key lokal yang belum masuk ke DB
      const unsyncedLocal = Array.from(readSet).filter((k) => !dbSet.has(k));
      if (unsyncedLocal.length > 0) {
        await ctx.supabase.from("notifikasi_dibaca").upsert(
          unsyncedLocal.map((notif_key) => ({
            id_pengguna: userMeta.idPengguna!,
            notif_key,
          })),
          { onConflict: "id_pengguna,notif_key" }
        );
      }
      for (const k of dbSet) {
        readSet.add(k);
      }
      saveLocalReadNotifKeys(userScope, readSet);
    }
  }

  const [periodeRes, kelasRes, relations, anakRes, raporRes] = await Promise.all([
    ctx.supabase
      .from("periode_penilaian")
      .select("id_periode, semester, tahun_ajaran")
      .eq("id_periode", ctx.idPeriode)
      .maybeSingle(),
    ctx.supabase
      .from("kelas")
      .select("id_kelas, nama_kelas, id_guru")
      .order("nama_kelas", { ascending: true }),
    loadKelasGuruRelations(ctx.supabase),
    ctx.supabase
      .from("anak")
      .select("id_anak, nama_anak, id_kelas, kelas(nama_kelas)")
      .order("nama_anak", { ascending: true }),
    ctx.supabase
      .from("rapor_naratif")
      .select(
        "id_rapor, id_anak, status, catatan_kepala, tanggal_disetujui, updated_at"
      )
      .eq("id_periode", ctx.idPeriode)
      .order("updated_at", { ascending: false }),
  ]);

  const semLabel = periodeRes.data?.semester ?? "1";
  const tahunLabel = periodeRes.data?.tahun_ajaran ?? "2026/2027";
  const allKelas = kelasRes.data ?? [];
  const allAnak = anakRes.data ?? [];
  const allRapor = raporRes.data ?? [];

  const anakById = new Map<
    number,
    { nama: string; idKelas: number; namaKelas: string }
  >();
  for (const a of allAnak) {
    const kObj = a.kelas as unknown as { nama_kelas?: string } | null;
    anakById.set(a.id_anak, {
      nama: a.nama_anak,
      idKelas: a.id_kelas,
      namaKelas: kObj?.nama_kelas ?? "Kelas PAUD",
    });
  }

  const pengajarByKelasId = new Map<number, string>();
  for (const k of allKelas) {
    const gIds = relations.guruIdsByKelas.get(k.id_kelas) ?? [];
    const gNames = gIds
      .map((gid) => relations.guruNamesById.get(gid))
      .filter((n): n is string => Boolean(n));
    if (gNames.length > 0) {
      pengajarByKelasId.set(k.id_kelas, gNames.join(", "));
    }
  }

  const items: AppNotificationItem[] = [];

  // ========================================================================
  // 1. NOTIFIKASI GURU (Difilter sesuai kelas mengajar guru terkait)
  // ========================================================================
  if (targetRole === "guru") {
    const assignedKelasIds = userMeta.idGuru
      ? relations.kelasIdsByGuru.get(userMeta.idGuru) ?? []
      : [];
    const ownKelasIdSet = new Set(assignedKelasIds);
    const ownKelasRows = allKelas.filter((k) => ownKelasIdSet.has(k.id_kelas));
    const hasSpecificKelas = ownKelasIdSet.size > 0;
    const scopeLabel = hasSpecificKelas
      ? ownKelasRows.map((k) => k.nama_kelas).join(", ")
      : "Semua Kelas";

    const scopedAnak = hasSpecificKelas
      ? allAnak.filter((a) => ownKelasIdSet.has(a.id_kelas))
      : allAnak;
    const scopedAnakIds = new Set(scopedAnak.map((a) => a.id_anak));

    for (const r of allRapor) {
      if (!scopedAnakIds.has(r.id_anak)) continue;
      const anakInfo = anakById.get(r.id_anak);
      if (!anakInfo) continue;

      const updatedDate = r.updated_at ? r.updated_at.slice(0, 10) : todayIso;
      const isToday = updatedDate === todayIso;

      if (r.status === "draf" && r.catatan_kepala) {
        const key = `guru-rev-${r.id_rapor}-${shortKeyHash(r.catatan_kepala)}`;
        items.push({
          id: key,
          group: isToday ? "Hari ini" : "Minggu ini",
          title: `Catatan revisi rapor ${anakInfo.nama}`,
          subtitle: `Kepala PAUD: "${r.catatan_kepala}"`,
          category: "revisi",
          icon: "/icons/chat-bubble.svg",
          href: `/rapor/${r.id_anak}`,
          unread: !readSet.has(key),
          timeLabel: formatIsoDateToId(updatedDate) || updatedDate,
        });
      } else if (r.status === "disetujui") {
        const tglSetuju = r.tanggal_disetujui
          ? r.tanggal_disetujui.slice(0, 10)
          : updatedDate;
        const key = `guru-app-${r.id_rapor}-${tglSetuju}`;
        items.push({
          id: key,
          group: tglSetuju === todayIso ? "Hari ini" : "Minggu ini",
          title: `Rapor ${anakInfo.nama} telah disetujui`,
          subtitle: `Kepala PAUD · ${
            formatIsoDateToId(tglSetuju) || "Siap diunduh PDF"
          }`,
          category: "disetujui",
          icon: "/icons/check-circle.svg",
          href: `/rapor/${r.id_anak}`,
          unread: !readSet.has(key),
          timeLabel: formatIsoDateToId(tglSetuju) || tglSetuju,
        });
      }
    }

    // Cek anak di kelas guru ini yang belum diobservasi pada periode aktif
    const { data: obsRows } = await ctx.supabase
      .from("observasi")
      .select("id_observasi, peserta_kegiatan!inner(id_anak, kegiatan_pembelajaran!inner(id_periode))")
      .eq("peserta_kegiatan.kegiatan_pembelajaran.id_periode", ctx.idPeriode);

    const observedIds = new Set<number>();
    for (const o of obsRows ?? []) {
      const pk = o.peserta_kegiatan as unknown as { id_anak?: number } | null;
      if (pk?.id_anak) observedIds.add(pk.id_anak);
    }

    const belumCount = scopedAnak.filter(
      (a) => !observedIds.has(a.id_anak)
    ).length;

    if (belumCount > 0) {
      const key = `guru-obs-rem-${ctx.idPeriode}-${scopeLabel}-${belumCount}`;
      items.push({
        id: key,
        group: "Minggu ini",
        title: `${belumCount} anak di ${scopeLabel} belum diobservasi`,
        subtitle: `Semester ${semLabel} (${tahunLabel}) · Ketuk untuk mencatat observasi`,
        category: "pengingat",
        icon: "/icons/clock.svg",
        href: "/observasi/catat",
        unread: !readSet.has(key),
      });
    }

    const pendingSync = await offlineDb.syncQueue
      .where("status")
      .anyOf("pending", "failed")
      .count()
      .catch(() => 0);

    if (pendingSync > 0) {
      const key = `guru-sync-${pendingSync}`;
      items.unshift({
        id: key,
        group: "Hari ini",
        title: `${pendingSync} catatan offline menunggu sinkronisasi`,
        subtitle: "Ketuk untuk kirim ke database Supabase",
        category: "offline",
        icon: "/icons/cloud-upload.svg",
        href: "/akun/offline",
        unread: !readSet.has(key),
      });
    }

    return {
      items,
      unreadCount: items.filter((i) => i.unread).length,
      scopeLabel,
    };
  }

  // ========================================================================
  // 2. NOTIFIKASI KEPALA PAUD (Rapor Diajukan & Hasil Karya Terbaru)
  // ========================================================================
  if (targetRole === "kepala_paud") {
    for (const r of allRapor) {
      if (r.status !== "diajukan") continue;
      const anakInfo = anakById.get(r.id_anak);
      if (!anakInfo) continue;
      const pengajar =
        pengajarByKelasId.get(anakInfo.idKelas) ?? "Guru Mengajar";
      const updatedDate = r.updated_at ? r.updated_at.slice(0, 10) : todayIso;
      const key = `kepala-diajukan-${r.id_rapor}-${updatedDate}`;

      items.push({
        id: key,
        group: updatedDate === todayIso ? "Hari ini" : "Minggu ini",
        title: `Rapor ${anakInfo.nama} menunggu tinjauan`,
        subtitle: `${anakInfo.namaKelas} (${pengajar}) · Klik untuk tinjau & setujui`,
        category: "diajukan",
        icon: "/icons/clipboard-check.svg",
        href: "/kepala",
        unread: !readSet.has(key),
        timeLabel: formatIsoDateToId(updatedDate) || updatedDate,
      });
    }

    const { data: recentKarya } = await ctx.supabase
      .from("hasil_karya")
      .select(
        "id_karya, judul_karya, tanggal_unggah, peserta_kegiatan!inner(id_anak, kegiatan_pembelajaran!inner(id_periode))"
      )
      .eq("peserta_kegiatan.kegiatan_pembelajaran.id_periode", ctx.idPeriode)
      .order("id_karya", { ascending: false })
      .limit(5);

    for (const kry of recentKarya ?? []) {
      const pk = kry.peserta_kegiatan as unknown as { id_anak?: number } | null;
      const anakInfo = pk?.id_anak ? anakById.get(pk.id_anak) : undefined;
      if (!anakInfo) continue;
      const tglStr = kry.tanggal_unggah
        ? kry.tanggal_unggah.slice(0, 10)
        : todayIso;
      const key = `kepala-karya-${kry.id_karya}`;

      items.push({
        id: key,
        group: tglStr === todayIso ? "Hari ini" : "Minggu ini",
        title: `Karya baru: "${kry.judul_karya}"`,
        subtitle: `${anakInfo.nama} (${anakInfo.namaKelas}) · Dokumentasi terunggah`,
        category: "karya",
        icon: "/icons/media-image.svg",
        href: "/kepala",
        unread: !readSet.has(key),
        timeLabel: formatIsoDateToId(tglStr) || tglStr,
      });
    }

    return {
      items,
      unreadCount: items.filter((i) => i.unread).length,
      scopeLabel: `Semester ${semLabel} · ${tahunLabel}`,
    };
  }

  // ========================================================================
  // 3. NOTIFIKASI OPERATOR CMS (Rapor Siap Cetak/WA & Kelengkapan Master)
  // ========================================================================
  for (const r of allRapor) {
    if (r.status !== "disetujui") continue;
    const anakInfo = anakById.get(r.id_anak);
    if (!anakInfo) continue;
    const tglSetuju = r.tanggal_disetujui
      ? r.tanggal_disetujui.slice(0, 10)
      : r.updated_at?.slice(0, 10) ?? todayIso;
    const key = `op-disetujui-${r.id_rapor}-${tglSetuju}`;

    items.push({
      id: key,
      group: tglSetuju === todayIso ? "Hari ini" : "Minggu ini",
      title: `Rapor ${anakInfo.nama} siap dicetak PDF`,
      subtitle: `${anakInfo.namaKelas} · Telah disetujui Kepala PAUD`,
      category: "disetujui",
      icon: "/icons/check-circle.svg",
      href: `/rapor/${r.id_anak}/pdf?from=operator`,
      unread: !readSet.has(key),
      timeLabel: formatIsoDateToId(tglSetuju) || tglSetuju,
    });
  }

  const kelasTanpaPengajar = allKelas.filter(
    (k) => (relations.guruIdsByKelas.get(k.id_kelas) ?? []).length === 0
  );
  for (const k of kelasTanpaPengajar) {
    const key = `op-noguru-${k.id_kelas}`;
    items.push({
      id: key,
      group: "Minggu ini",
      title: `${k.nama_kelas} belum memiliki Guru Mengajar`,
      subtitle: "Tetapkan guru mengajar di menu Guru & Kelas",
      category: "pengingat",
      icon: "/icons/clock.svg",
      href: "/operator/guru-kelas",
      unread: !readSet.has(key),
    });
  }

  return {
    items,
    unreadCount: items.filter((i) => i.unread).length,
    scopeLabel: `Operator · Semester ${semLabel}`,
  };
}


