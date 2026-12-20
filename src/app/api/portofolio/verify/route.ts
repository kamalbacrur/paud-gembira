import { NextResponse } from "next/server";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import {
  createServiceRoleClient,
  getServerSupabaseEnv,
} from "@/lib/supabase/serverAdmin";
import { checkRateLimit, extractClientIp } from "@/lib/security/rateLimiter";

const SIGNED_URL_TTL_SEC = 15 * 60; // 15 menit untuk keamanan foto anak
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      identifier?: string | number;
      anakId?: number;
      tanggalLahir?: string;
    } | null;

    const rawId = String(body?.identifier ?? body?.anakId ?? "").trim();
    const tanggalLahir = String(body?.tanggalLahir ?? "").trim();
    const isUuid = UUID_REGEX.test(rawId);
    const numericId = !isUuid ? Number(rawId) : NaN;
    const isValidNumeric = !isUuid && Number.isInteger(numericId) && numericId > 0;

    if ((!isUuid && !isValidNumeric) || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalLahir)) {
      return NextResponse.json(
        {
          valid: false,
          errorMessage: "Format data verifikasi tanggal lahir tidak valid.",
          karyaList: [],
        },
        { status: 400 }
      );
    }

    const clientIp = extractClientIp(request);
    const limit = checkRateLimit(
      `portofolio:verify:${clientIp}:${rawId.toLowerCase()}`,
      8,
      10 * 60_000
    );
    const ipWideLimit = checkRateLimit(
      `portofolio:verify:ip:${clientIp}`,
      25,
      10 * 60_000
    );

    if (!limit.allowed || !ipWideLimit.allowed) {
      const waitSec = Math.max(limit.retryAfterSec, ipWideLimit.retryAfterSec);
      const waitMin = Math.max(1, Math.ceil(waitSec / 60));
      return NextResponse.json(
        {
          valid: false,
          errorMessage: `Terlalu banyak percobaan verifikasi. Coba lagi dalam ${waitMin} menit.`,
          karyaList: [],
        },
        {
          status: 429,
          headers: { "Retry-After": String(waitSec) },
        }
      );
    }

    const { url, anonKey } = getServerSupabaseEnv();
    if (!url || !anonKey) {
      return NextResponse.json(
        {
          valid: false,
          errorMessage: "Koneksi server Supabase belum dikonfigurasi.",
          karyaList: [],
        },
        { status: 500 }
      );
    }

    const anonClient = createSupabaseJsClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const adminClient = createServiceRoleClient();

    const rpcResult = isUuid
      ? await anonClient.rpc("verify_portofolio_ortu_by_token", {
          p_token: rawId,
          p_tanggal_lahir: tanggalLahir,
        })
      : await anonClient.rpc("verify_portofolio_ortu", {
          p_id_anak: numericId,
          p_tanggal_lahir: tanggalLahir,
        });

    const { data, error } = rpcResult;

    if (error || !data || typeof data !== "object") {
      return NextResponse.json(
        {
          valid: false,
          errorMessage:
            "Gagal memverifikasi tanggal lahir. Pastikan koneksi internet stabil lalu coba lagi.",
          karyaList: [],
        },
        { status: 502 }
      );
    }

    const payload = data as {
      valid?: boolean;
      anak?: {
        id_anak: number;
        nama_anak: string;
        nisn?: string;
        nomor_induk?: string;
        jenis_kelamin: string;
        nama_kelas: string;
      };
      karya?: {
        id_karya: number;
        judul_karya: string;
        file_dokumentasi: string;
        keterangan: string;
        tanggal_unggah?: string;
        judul_kegiatan: string;
        tema: string;
        semester: string;
        tahun_ajaran: string;
      }[];
    };

    if (!payload.valid || !payload.anak) {
      return NextResponse.json(
        {
          valid: false,
          errorMessage:
            "Tanggal lahir belum sesuai dengan data sekolah. Pastikan tanggal, bulan, dan tahun lahir anak sudah benar.",
          karyaList: [],
        },
        { status: 401 }
      );
    }

    const resolvedAnakId = payload.anak.id_anak;
    const storageClient = adminClient ?? anonClient;
    const karyaList = await Promise.all(
      (payload.karya ?? []).map(async (row) => {
        const docPath = row.file_dokumentasi ?? "";
        let fileUrl: string | undefined;
        if (docPath.includes("/")) {
          const { data: signed } = await storageClient.storage
            .from("hasil-karya")
            .createSignedUrl(docPath, SIGNED_URL_TTL_SEC);
          if (signed?.signedUrl) {
            fileUrl = signed.signedUrl;
          } else {
            const { data: pub } = anonClient.storage
              .from("hasil-karya")
              .getPublicUrl(docPath);
            fileUrl = pub?.publicUrl;
          }
        }
        const namaFile = docPath.split("/").pop() || docPath || "karya.jpg";
        return {
          id: `sb-kry-${row.id_karya}`,
          anakId: resolvedAnakId,
          judulKarya: row.judul_karya,
          namaFile,
          isPdf: namaFile.toLowerCase().endsWith(".pdf"),
          fileUrl,
          keterangan: row.keterangan ?? "",
          tanggalLabel: row.tanggal_unggah
            ? new Date(row.tanggal_unggah).toLocaleDateString("id-ID", {
                timeZone: "Asia/Jakarta",
                day: "numeric",
                month: "long",
                year: "numeric",
              })
            : "-",
          judulKegiatan: row.judul_kegiatan,
          temaKegiatan: row.tema,
          semester: row.semester === "2" ? "2" : "1",
          tahunAjaran: row.tahun_ajaran,
        };
      })
    );

    return NextResponse.json({
      valid: true,
      anak: {
        idAnak: resolvedAnakId,
        namaAnak: payload.anak.nama_anak,
        nomorInduk: payload.anak.nisn ?? payload.anak.nomor_induk ?? "",
        jenisKelamin: payload.anak.jenis_kelamin,
        namaKelas: payload.anak.nama_kelas,
      },
      karyaList,
    });
  } catch {
    return NextResponse.json(
      {
        valid: false,
        errorMessage: "Terjadi kesalahan saat memverifikasi portofolio.",
        karyaList: [],
      },
      { status: 500 }
    );
  }
}
