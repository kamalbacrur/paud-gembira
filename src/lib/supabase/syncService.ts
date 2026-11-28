import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { offlineDb, type OfflineSyncItem } from "@/lib/offline/db";
import {
  ANAK_KELAS_A,
  loadAnekdotList,
  loadKaryaList,
  loadKegiatanList,
  loadObservasiList,
  loadRaporList,
  saveAnekdotList,
  saveKaryaList,
  saveKegiatanList,
  saveObservasiList,
  saveRaporList,
  type AnekdotItem,
  type CapaianCode,
  type HasilKaryaItem,
  type KegiatanItem,
  type ObservasiItem,
  type RaporItem,
  type RaporStatus,
} from "@/lib/data/guruStore";
import type { AnakCmsItem } from "@/lib/data/cmsStore";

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
  return new Date().toISOString().slice(0, 10);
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

    const [{ data: guruRow }, { data: kelasRow }, { data: periodeRow }] =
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
      idGuru: guruRow?.id_guru ?? 1,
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
          judul_kegiatan: "Kegiatan Harian Kelas A",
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
    return { synced: true };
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
      return { synced: false };
    }
    return { synced: true };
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
      return { synced: false };
    }
    return { synced: true };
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
      return { synced: false };
    }
    return { synced: true };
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
  if (!ctx) return { synced: isOnline() };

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
    // Mode demo lokal: tandai antrean selesai saat online
    for (const item of pending) {
      if (item.id !== undefined) {
        await offlineDb.syncQueue.update(item.id, {
          status: "synced",
          updatedAt: new Date().toISOString(),
        });
      }
    }
    return { syncedCount: pending.length, failedCount: 0, mode: "demo" };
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

  // Perbarui flag synced di cache lokal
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
    const [kegRes, ankRes, rapRes] = await Promise.all([
      ctx.supabase
        .from("kegiatan_pembelajaran")
        .select("id_kegiatan, judul_kegiatan, tema, tanggal_kegiatan, deskripsi")
        .order("id_kegiatan", { ascending: false })
        .limit(20),
      ctx.supabase
        .from("catatan_anekdot")
        .select(
          "id_anekdot, id_anak, tanggal, waktu, tempat, uraian_kejadian, analisis_guru"
        )
        .order("id_anekdot", { ascending: false })
        .limit(30),
      ctx.supabase
        .from("rapor_naratif")
        .select("id_rapor, id_anak, status, catatan_kepala, tanggal_disetujui")
        .order("id_rapor", { ascending: false }),
    ]);

    if (kegRes.data && kegRes.data.length > 0) {
      const remoteKegiatan: KegiatanItem[] = kegRes.data.map((row) => ({
        id: String(row.id_kegiatan),
        judul: row.judul_kegiatan,
        tema: row.tema ?? "Tema Kelas A",
        tanggal: row.tanggal_kegiatan,
        waktu: "08.00–09.00",
        aspek: "Seni & Motorik Halus",
        tujuan: row.deskripsi ?? "",
        status: "Berlangsung",
        isToday: row.tanggal_kegiatan === toIsoDate(),
        pesertaIds: ANAK_KELAS_A.map((a) => a.id),
      }));
      const localKeg = loadKegiatanList();
      const merged = [
        ...remoteKegiatan,
        ...localKeg.filter((l) => !remoteKegiatan.some((r) => r.judul === l.judul)),
      ];
      saveKegiatanList(merged);
    }

    if (ankRes.data && ankRes.data.length > 0) {
      const remoteAnekdot: AnekdotItem[] = ankRes.data.map((row) => {
        const waktuShort = String(row.waktu ?? "09:00").slice(0, 5).replace(":", ".");
        return {
          id: `sb-ank-${row.id_anekdot}`,
          anakId: row.id_anak,
          tanggal: row.tanggal,
          waktu: waktuShort,
          waktuLabel: `${row.tanggal} · ${waktuShort}`,
          tempat: row.tempat ?? "Kelas A",
          uraianKejadian: row.uraian_kejadian,
          analisisGuru: row.analisis_guru ?? "",
          aspekTags: ["Sosial Emosional"],
          updatedBy: "Guru Kelas",
          updatedAtLabel: `${row.tanggal}, ${waktuShort}`,
          synced: true,
        };
      });
      const localAnk = loadAnekdotList();
      const merged = [
        ...remoteAnekdot,
        ...localAnk.filter(
          (l) => !remoteAnekdot.some((r) => r.uraianKejadian === l.uraianKejadian)
        ),
      ];
      saveAnekdotList(merged);
    }

    if (rapRes.data && rapRes.data.length > 0) {
      const localRapor = loadRaporList();
      const updatedRapor = localRapor.map((item) => {
        const remote = rapRes.data.find((r) => r.id_anak === item.anakId);
        if (!remote) return item;
        const mappedStatus: RaporStatus =
          remote.status === "disetujui"
            ? "disetujui"
            : remote.status === "diajukan"
              ? "diajukan"
              : remote.catatan_kepala
                ? "revisi"
                : item.status;
        return {
          ...item,
          status: mappedStatus,
          catatanKepala: remote.catatan_kepala ?? item.catatanKepala,
          tanggalDisetujui: remote.tanggal_disetujui
            ? new Date(remote.tanggal_disetujui).toLocaleDateString("id-ID")
            : item.tanggalDisetujui,
        };
      });
      saveRaporList(updatedRapor);
    }

    return true;
  } catch {
    return false;
  }
}

export async function fetchAnakCmsFromSupabase(): Promise<AnakCmsItem[] | null> {
  const ctx = await getActiveContext();
  if (!ctx) return null;

  const { data, error } = await ctx.supabase
    .from("anak")
    .select(
      "id_anak, nomor_induk, nama_anak, tanggal_lahir, jenis_kelamin, nama_orang_tua, no_telepon_orang_tua, kelas(nama_kelas)"
    )
    .order("id_anak", { ascending: false });

  if (error || !data || data.length === 0) return null;

  return data.map((row) => {
    const kelasObj = row.kelas as unknown as { nama_kelas?: string } | null;
    return {
      id: row.id_anak,
      nomorInduk: row.nomor_induk,
      namaAnak: row.nama_anak,
      kelas: kelasObj?.nama_kelas ?? "Kelas A",
      jenisKelamin: row.jenis_kelamin === "L" ? "L" : "P",
      tanggalLahir: row.tanggal_lahir,
      namaOrangTua: row.nama_orang_tua,
      noTeleponOrtu: row.no_telepon_orang_tua ?? "-",
      statusRapor: "Draf",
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
}): Promise<{ id?: number; synced: boolean }> {
  const ctx = await getActiveContext();
  if (!ctx) return { synced: false };

  const { data: kelasRow } = await ctx.supabase
    .from("kelas")
    .select("id_kelas")
    .eq("nama_kelas", payload.kelas)
    .limit(1)
    .maybeSingle();

  const { data, error } = await ctx.supabase
    .from("anak")
    .insert({
      id_kelas: kelasRow?.id_kelas ?? ctx.idKelas,
      nomor_induk: payload.nomorInduk,
      nama_anak: payload.namaAnak,
      tanggal_lahir: payload.tanggalLahir,
      jenis_kelamin: payload.jenisKelamin,
      nama_orang_tua: payload.namaOrangTua,
      no_telepon_orang_tua: payload.noTeleponOrtu,
    })
    .select("id_anak")
    .single();

  if (error || !data) return { synced: false };
  return { id: data.id_anak, synced: true };
}

export async function deleteAnakInSupabase(idAnak: number): Promise<boolean> {
  const ctx = await getActiveContext();
  if (!ctx) return false;
  const { error } = await ctx.supabase
    .from("anak")
    .delete()
    .eq("id_anak", idAnak);
  return !error;
}
