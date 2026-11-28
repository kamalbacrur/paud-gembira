import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { offlineDb, type OfflineSyncItem } from "@/lib/offline/db";
import { computeInitials } from "@/lib/auth/sessionProfile";
import { getWibIsoDate } from "@/lib/utils/wibDate";
import {
  loadAnekdotList,
  loadKaryaList,
  loadObservasiList,
  saveAnakList,
  saveAnekdotList,
  saveKaryaList,
  saveKegiatanList,
  saveObservasiList,
  saveRaporList,
  type AnakItem,
  type AnekdotItem,
  type CapaianCode,
  type HasilKaryaItem,
  type IndikatorItem,
  type KegiatanItem,
  type ObservasiItem,
  type RaporItem,
  type RaporStatus,
} from "@/lib/data/guruStore";
import type {
  AnakCmsItem,
  GuruCmsItem,
  KelasCmsItem,
  PenggunaCmsItem,
  PeriodeCmsItem,
  TemplatNarasiItem,
} from "@/lib/data/cmsStore";

interface ActiveContext {
  supabase: NonNullable<ReturnType<typeof createClient>>;
  userId: string;
  userEmail: string;
  idGuru: number;
  idKelas: number;
  idPeriode: number;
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

async function getActiveContext(): Promise<ActiveContext | null> {
  if (!isSupabaseConfigured() || !isOnline()) return null;
  const supabase = createClient();
  if (!supabase) return null;

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) return null;

    const { data: penggunaRow } = await supabase
      .from("pengguna")
      .select("id_pengguna")
      .eq("auth_user_id", session.user.id)
      .maybeSingle();

    let idGuru = 1;
    if (penggunaRow?.id_pengguna) {
      const { data: ownGuru } = await supabase
        .from("guru")
        .select("id_guru")
        .eq("id_pengguna", penggunaRow.id_pengguna)
        .maybeSingle();
      if (ownGuru?.id_guru) {
        idGuru = ownGuru.id_guru;
      }
    }

    const [{ data: anyGuru }, { data: kelasRow }, { data: periodeRow }] =
      await Promise.all([
        supabase.from("guru").select("id_guru").limit(1).maybeSingle(),
        supabase.from("kelas").select("id_kelas").limit(1).maybeSingle(),
        supabase
          .from("periode_penilaian")
          .select("id_periode")
          .eq("status", "aktif")
          .limit(1)
          .maybeSingle(),
      ]);

    return {
      supabase,
      userId: session.user.id,
      userEmail: session.user.email ?? "",
      idGuru: idGuru || anyGuru?.id_guru || 1,
      idKelas: kelasRow?.id_kelas ?? 1,
      idPeriode: periodeRow?.id_periode ?? 1,
    };
  } catch {
    return null;
  }
}

export async function getSyncConnectionStatus(): Promise<{
  mode: "supabase" | "demo";
  userEmail?: string;
}> {
  const ctx = await getActiveContext();
  if (!ctx) return { mode: "demo" };
  return { mode: "supabase", userEmail: ctx.userEmail };
}

async function enqueueOffline(
  table: OfflineSyncItem["table"],
  action: OfflineSyncItem["action"],
  payload: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  await offlineDb.syncQueue.add({
    clientId: crypto.randomUUID(),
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

export async function syncAnekdotToSupabase(
  item: AnekdotItem
): Promise<{ synced: boolean }> {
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
      return { synced: false };
    }
    return { synced: false };
  }

  const clientId = crypto.randomUUID();
  const { error } = await ctx.supabase.from("catatan_anekdot").upsert(
    {
      client_id: clientId,
      id_anak: item.anakId,
      id_guru: ctx.idGuru,
      tanggal: toIsoDate(item.tanggal),
      waktu: toSqlTime(item.waktu),
      tempat: item.tempat,
      uraian_kejadian: item.uraianKejadian,
      analisis_guru: item.analisisGuru,
    },
    { onConflict: "client_id" }
  );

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

  return { synced: true };
}

export async function syncKegiatanToSupabase(
  item: KegiatanItem
): Promise<{ synced: boolean }> {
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

  const clientId = crypto.randomUUID();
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

  return { synced: true };
}

export async function syncObservasiToSupabase(
  item: ObservasiItem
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

  const { error } = await ctx.supabase.from("observasi").upsert(
    {
      id_peserta: idPeserta,
      id_indikator: item.indikatorId,
      capaian: item.capaian,
      catatan_observasi: item.catatan,
    },
    { onConflict: "id_peserta,id_indikator" }
  );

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
  rawFile?: File | null
): Promise<{ synced: boolean; signedUrl?: string }> {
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
    return { synced: false };
  }

  let filePath = `anak-${item.anakId}/${Date.now()}-${item.namaFile.replace(
    /[^a-zA-Z0-9._-]/g,
    "_"
  )}`;
  let signedUrl: string | undefined;

  if (rawFile) {
    const { data: uploaded, error: uploadError } = await ctx.supabase.storage
      .from("hasil-karya")
      .upload(filePath, rawFile, {
        cacheControl: "3600",
        upsert: false,
      });

    if (!uploadError && uploaded?.path) {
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
    return { synced: false, signedUrl };
  }

  const { error } = await ctx.supabase.from("hasil_karya").insert({
    id_peserta: idPeserta,
    judul_karya: item.judulKarya,
    file_dokumentasi: filePath,
    keterangan: item.keterangan,
  });

  if (error) {
    await enqueueOffline("hasil_karya", "insert", {
      localId: item.id,
      anakId: item.anakId,
      kegiatanId: item.kegiatanId,
      judul_karya: item.judulKarya,
      file_dokumentasi: filePath,
      keterangan: item.keterangan,
    });
    return { synced: false, signedUrl };
  }

  return { synced: true, signedUrl };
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
    const [anakRes, kegRes, obsRes, ankRes, kryRes, rapRes] = await Promise.all([
      ctx.supabase
        .from("anak")
        .select("id_anak, nama_anak, tanggal_lahir, kelas(nama_kelas)")
        .order("nama_anak", { ascending: true }),
      ctx.supabase
        .from("kegiatan_pembelajaran")
        .select(
          "id_kegiatan, judul_kegiatan, tema, tanggal_kegiatan, deskripsi, peserta_kegiatan(id_anak)"
        )
        .order("id_kegiatan", { ascending: false })
        .limit(30),
      ctx.supabase
        .from("observasi")
        .select(
          "id_observasi, id_indikator, capaian, catatan_observasi, tanggal_observasi, peserta_kegiatan(id_kegiatan, id_anak)"
        )
        .order("id_observasi", { ascending: false })
        .limit(100),
      ctx.supabase
        .from("catatan_anekdot")
        .select(
          "id_anekdot, id_anak, tanggal, waktu, tempat, uraian_kejadian, analisis_guru"
        )
        .order("id_anekdot", { ascending: false })
        .limit(50),
      ctx.supabase
        .from("hasil_karya")
        .select(
          "id_karya, judul_karya, file_dokumentasi, keterangan, tanggal_unggah, peserta_kegiatan(id_kegiatan, id_anak)"
        )
        .order("id_karya", { ascending: false })
        .limit(50),
      ctx.supabase
        .from("rapor_naratif")
        .select(
          "id_rapor, id_anak, status, catatan_kepala, tanggal_disetujui, detail_rapor(narasi_akhir, aspek_perkembangan(nama_aspek))"
        )
        .order("id_rapor", { ascending: false }),
    ]);

    const anakItems: AnakItem[] = (anakRes.data ?? []).map((row) => {
      const kelasObj = row.kelas as unknown as { nama_kelas?: string } | null;
      return {
        id: row.id_anak,
        inisial: computeInitials(row.nama_anak),
        nama: row.nama_anak,
        kelas: kelasObj?.nama_kelas ?? "Kelas A",
        usia: computeAgeLabel(row.tanggal_lahir),
      };
    });
    saveAnakList(anakItems);

    const kegiatanItems: KegiatanItem[] = (kegRes.data ?? []).map((row) => {
      const pesertaArr = (row.peserta_kegiatan as unknown as { id_anak: number }[] | null) ?? [];
      return {
        id: String(row.id_kegiatan),
        judul: row.judul_kegiatan,
        tema: row.tema ?? "Kegiatan PAUD",
        tanggal: row.tanggal_kegiatan,
        waktu: "08.00–09.00",
        aspek: "Perkembangan Anak",
        tujuan: row.deskripsi ?? "",
        status: "Berlangsung",
        isToday: row.tanggal_kegiatan === todayIso,
        pesertaIds: pesertaArr.map((p) => p.id_anak),
      };
    });
    saveKegiatanList(kegiatanItems);

    const observasiItems: ObservasiItem[] = (obsRes.data ?? []).map((row) => {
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

    const anekdotItems: AnekdotItem[] = (ankRes.data ?? []).map((row) => {
      const waktuShort = String(row.waktu ?? "09:00").slice(0, 5).replace(":", ".");
      return {
        id: `sb-ank-${row.id_anekdot}`,
        anakId: row.id_anak,
        tanggal: row.tanggal,
        waktu: waktuShort,
        waktuLabel: `${row.tanggal} · ${waktuShort}`,
        tempat: row.tempat ?? "Kelas",
        uraianKejadian: row.uraian_kejadian,
        analisisGuru: row.analisis_guru ?? "",
        aspekTags: ["Sosial Emosional"],
        updatedBy: "Guru",
        updatedAtLabel: `${row.tanggal}, ${waktuShort}`,
        synced: true,
      };
    });
    saveAnekdotList(anekdotItems);

    const karyaItems: HasilKaryaItem[] = (kryRes.data ?? []).map((row) => {
      const pObj = row.peserta_kegiatan as unknown as {
        id_kegiatan?: number;
        id_anak?: number;
      } | null;
      return {
        id: `sb-kry-${row.id_karya}`,
        anakId: pObj?.id_anak ?? 0,
        kegiatanId: String(pObj?.id_kegiatan ?? ""),
        judulKarya: row.judul_karya,
        namaFile: row.file_dokumentasi.split("/").pop() ?? row.file_dokumentasi,
        ukuranLabel: "Tersimpan",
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
    });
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
            | { narasi_akhir?: string; aspek_perkembangan?: { nama_aspek?: string } }[]
            | null
        )?.map((d) => ({
          aspek: d.aspek_perkembangan?.nama_aspek ?? "Aspek",
          capaian: "BSH" as CapaianCode,
          narasi: d.narasi_akhir ?? "",
        })) ?? [];

      return {
        anakId: anak.id,
        semester: "1",
        status,
        observasiCount: obsCount,
        anekdotCount: ankCount,
        karyaCount: kryCount,
        missingAspek: obsCount + ankCount + kryCount === 0 ? ["Observasi", "Anekdot"] : [],
        catatanKepala: remote?.catatan_kepala ?? undefined,
        tanggalDisetujui: remote?.tanggal_disetujui
          ? new Date(remote.tanggal_disetujui).toLocaleDateString("id-ID", {
              timeZone: "Asia/Jakarta",
            })
          : undefined,
        savedAtLabel: "-",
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
// OPERATOR & KEPALA PAUD CMS LIVE SUPABASE QUERIES
// ============================================================================

export async function fetchOperatorDashboardStats(): Promise<{
  totalAnak: number;
  totalGuru: number;
  totalKelas: number;
  periodeLabel: string;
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

  return {
    totalAnak: anakCount.count ?? 0,
    totalGuru: guruCount.count ?? 0,
    totalKelas: kelasCount.count ?? 0,
    periodeLabel: periodeRes.data ? `Sem ${periodeRes.data.semester}` : "Sem 1",
  };
}

export async function fetchAnakCmsFromSupabase(): Promise<AnakCmsItem[]> {
  const ctx = await getActiveContext();
  if (!ctx) return [];

  const [{ data: anakRows }, { data: raporRows }] = await Promise.all([
    ctx.supabase
      .from("anak")
      .select(
        "id_anak, nomor_induk, nama_anak, tanggal_lahir, jenis_kelamin, nama_orang_tua, no_telepon_orang_tua, kelas(nama_kelas)"
      )
      .order("id_anak", { ascending: false }),
    ctx.supabase.from("rapor_naratif").select("id_anak, status"),
  ]);

  return (anakRows ?? []).map((row) => {
    const kelasObj = row.kelas as unknown as { nama_kelas?: string } | null;
    const rap = (raporRows ?? []).find((r) => r.id_anak === row.id_anak);
    const statusRapor: AnakCmsItem["statusRapor"] =
      rap?.status === "disetujui"
        ? "Disetujui"
        : rap?.status === "diajukan"
          ? "Diajukan"
          : rap?.status === "draf"
            ? "Draf"
            : "Belum";

    return {
      id: row.id_anak,
      nomorInduk: row.nomor_induk,
      namaAnak: row.nama_anak,
      kelas: kelasObj?.nama_kelas ?? "Kelas A",
      jenisKelamin: row.jenis_kelamin === "L" ? "L" : "P",
      tanggalLahir: row.tanggal_lahir,
      namaOrangTua: row.nama_orang_tua,
      noTeleponOrtu: row.no_telepon_orang_tua ?? "-",
      statusRapor,
    };
  });
}

export async function createAnakInSupabase(payload: {
  nomorInduk: string;
  namaAnak: string;
  kelas: string;
  jenisKelamin: "L" | "P";
  tanggalLahir: string;
  namaOrangTua: string;
  noTeleponOrtu: string;
}): Promise<{ id?: number; synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: "Sesi Supabase belum aktif." };

  let idKelas = ctx.idKelas;
  const { data: kelasRow } = await ctx.supabase
    .from("kelas")
    .select("id_kelas")
    .eq("nama_kelas", payload.kelas)
    .limit(1)
    .maybeSingle();

  if (kelasRow?.id_kelas) {
    idKelas = kelasRow.id_kelas;
  }

  const { data, error } = await ctx.supabase
    .from("anak")
    .insert({
      id_kelas: idKelas,
      nomor_induk: payload.nomorInduk,
      nama_anak: payload.namaAnak,
      tanggal_lahir: payload.tanggalLahir,
      jenis_kelamin: payload.jenisKelamin,
      nama_orang_tua: payload.namaOrangTua,
      no_telepon_orang_tua: payload.noTeleponOrtu,
    })
    .select("id_anak")
    .single();

  if (error || !data) {
    return { synced: false, errorMessage: error?.message };
  }
  return { id: data.id_anak, synced: true };
}

export async function deleteAnakInSupabase(idAnak: number): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const { error } = await ctx.supabase.from("anak").delete().eq("id_anak", idAnak);
  return !error;
}

export async function fetchGuruCmsFromSupabase(): Promise<GuruCmsItem[]> {
  const ctx = await getActiveContext();
  if (!ctx) return [];

  const [{ data: guruRows }, { data: kelasRows }, { data: anakRows }, { data: raporRows }] =
    await Promise.all([
      ctx.supabase
        .from("guru")
        .select("id_guru, nip, nama_guru, no_telepon, pengguna(email, status_aktif)")
        .order("id_guru", { ascending: true }),
      ctx.supabase.from("kelas").select("id_kelas, id_guru, nama_kelas"),
      ctx.supabase.from("anak").select("id_anak, id_kelas"),
      ctx.supabase.from("rapor_naratif").select("id_anak, status"),
    ]);

  return (guruRows ?? []).map((g) => {
    const pObj = g.pengguna as unknown as { email?: string; status_aktif?: boolean } | null;
    const kelasMilik = (kelasRows ?? []).find((k) => k.id_guru === g.id_guru);
    const anakDiKelas = kelasMilik
      ? (anakRows ?? []).filter((a) => a.id_kelas === kelasMilik.id_kelas)
      : [];
    const raporDiajukan = anakDiKelas.filter((a) =>
      (raporRows ?? []).some(
        (r) => r.id_anak === a.id_anak && (r.status === "diajukan" || r.status === "disetujui")
      )
    ).length;

    return {
      id: g.id_guru,
      nip: g.nip ?? "-",
      nama: g.nama_guru,
      email: pObj?.email ?? "-",
      noTelepon: g.no_telepon ?? "-",
      kelas: kelasMilik?.nama_kelas ?? "Belum ditentukan",
      statusAktif: pObj?.status_aktif ?? true,
      progresObservasi: `0/${anakDiKelas.length} anak`,
      raporDiajukan,
      totalAnak: anakDiKelas.length,
    };
  });
}

export async function createGuruInSupabase(payload: {
  nama: string;
  email: string;
  nip?: string;
}): Promise<{ id?: number; synced: boolean; errorMessage?: string }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false, errorMessage: "Sesi Supabase belum aktif." };

  const username = payload.email.split("@")[0].toLowerCase();
  const { data: userRow, error: userErr } = await ctx.supabase
    .from("pengguna")
    .upsert(
      {
        username,
        email: payload.email.toLowerCase(),
        password: "managed-by-supabase-auth",
        peran: "guru",
        status_aktif: true,
      },
      { onConflict: "email" }
    )
    .select("id_pengguna")
    .single();

  if (userErr || !userRow) {
    return { synced: false, errorMessage: userErr?.message };
  }

  const { data: guruRow, error: guruErr } = await ctx.supabase
    .from("guru")
    .insert({
      id_pengguna: userRow.id_pengguna,
      nip: payload.nip || `NIP-${Date.now().toString().slice(-6)}`,
      nama_guru: payload.nama,
      no_telepon: "-",
    })
    .select("id_guru")
    .single();

  if (guruErr || !guruRow) {
    return { synced: false, errorMessage: guruErr?.message };
  }

  return { id: guruRow.id_guru, synced: true };
}

export async function fetchKelasCmsFromSupabase(): Promise<KelasCmsItem[]> {
  const ctx = await getActiveContext();
  if (!ctx) return [];

  const [{ data: kelasRows }, { data: anakRows }] = await Promise.all([
    ctx.supabase
      .from("kelas")
      .select("id_kelas, nama_kelas, tahun_ajaran, guru(nama_guru)")
      .order("id_kelas", { ascending: true }),
    ctx.supabase.from("anak").select("id_anak, id_kelas"),
  ]);

  return (kelasRows ?? []).map((k) => {
    const gObj = k.guru as unknown as { nama_guru?: string } | null;
    const jumlahAnak = (anakRows ?? []).filter((a) => a.id_kelas === k.id_kelas).length;
    return {
      id: k.id_kelas,
      namaKelas: k.nama_kelas,
      tahunAjaran: k.tahun_ajaran,
      waliKelas: gObj?.nama_guru ?? "Belum ditentukan",
      jumlahAnak,
    };
  });
}

export async function createKelasInSupabase(payload: {
  namaKelas: string;
  tahunAjaran: string;
}): Promise<{ id?: number; synced: boolean }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false };

  const { data, error } = await ctx.supabase
    .from("kelas")
    .insert({
      nama_kelas: payload.namaKelas,
      tahun_ajaran: payload.tahunAjaran,
    })
    .select("id_kelas")
    .single();

  if (error || !data) return { synced: false };
  return { id: data.id_kelas, synced: true };
}

export async function deleteKelasInSupabase(idKelas: number): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const { error } = await ctx.supabase.from("kelas").delete().eq("id_kelas", idKelas);
  return !error;
}

export async function fetchKurikulumCmsFromSupabase(): Promise<{
  periodeList: PeriodeCmsItem[];
  indikatorList: IndikatorItem[];
  templatList: TemplatNarasiItem[];
}> {
  const ctx = await getActiveContext();
  if (!ctx) {
    return { periodeList: [], indikatorList: [], templatList: [] };
  }

  const [perRes, indRes, tmpRes] = await Promise.all([
    ctx.supabase
      .from("periode_penilaian")
      .select("id_periode, tahun_ajaran, semester, tanggal_mulai, tanggal_selesai, status")
      .order("id_periode", { ascending: true }),
    ctx.supabase
      .from("indikator")
      .select("id_indikator, kode_indikator, deskripsi_indikator, aspek_perkembangan(nama_aspek)")
      .order("id_indikator", { ascending: true }),
    ctx.supabase
      .from("templat_narasi")
      .select("id_templat, capaian, kalimat_templat, aspek_perkembangan(nama_aspek)")
      .order("id_templat", { ascending: true }),
  ]);

  const periodeList: PeriodeCmsItem[] = (perRes.data ?? []).map((p) => ({
    id: p.id_periode,
    tahunAjaran: p.tahun_ajaran,
    semester: p.semester === "2" ? "2" : "1",
    tanggalMulai: p.tanggal_mulai,
    tanggalSelesai: p.tanggal_selesai,
    status: p.status === "selesai" ? "selesai" : "aktif",
  }));

  const indikatorList: IndikatorItem[] = (indRes.data ?? []).map((i) => {
    const aObj = i.aspek_perkembangan as unknown as { nama_aspek?: string } | null;
    const aspek = aObj?.nama_aspek ?? "Aspek";
    return {
      id: i.id_indikator,
      kode: i.kode_indikator,
      aspek,
      label: `${aspek} · ${i.deskripsi_indikator}`,
    };
  });

  const templatList: TemplatNarasiItem[] = (tmpRes.data ?? []).map((t) => {
    const aObj = t.aspek_perkembangan as unknown as { nama_aspek?: string } | null;
    return {
      id: t.id_templat,
      aspek: aObj?.nama_aspek ?? "Aspek",
      capaian: t.capaian as CapaianCode,
      kalimat: t.kalimat_templat,
    };
  });

  return { periodeList, indikatorList, templatList };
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

export async function fetchPenggunaCmsFromSupabase(): Promise<PenggunaCmsItem[]> {
  const ctx = await getActiveContext();
  if (!ctx) return [];

  const { data } = await ctx.supabase
    .from("pengguna")
    .select("id_pengguna, username, email, peran, status_aktif, guru(nama_guru)")
    .order("peran", { ascending: true });

  return (data ?? []).map((u) => {
    const gObj = u.guru as unknown as { nama_guru?: string } | { nama_guru?: string }[] | null;
    const guruName = Array.isArray(gObj) ? gObj[0]?.nama_guru : gObj?.nama_guru;
    const fallbackName =
      u.peran === "operator"
        ? "Operator PAUD"
        : u.peran === "kepala_paud"
          ? "Kepala PAUD RW 06"
          : u.username;

    return {
      id: u.id_pengguna,
      username: u.username,
      nama: guruName ?? fallbackName,
      email: u.email ?? "-",
      peran: u.peran as PenggunaCmsItem["peran"],
      statusAktif: u.status_aktif,
    };
  });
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
  return !error;
}

export async function sendResetPasswordEmail(email: string): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const { error } = await ctx.supabase.auth.resetPasswordForEmail(email);
  return !error;
}
