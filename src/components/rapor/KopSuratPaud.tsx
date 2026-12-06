import React from "react";

export function KopSuratPaud() {
  return (
    <header className="w-full border-b-[2.5px] border-[#111827] pb-[12px] mb-[2px] print:pb-[8px] print:mb-0">
      <div className="flex items-center justify-between gap-[10px] sm:gap-[16px] print:gap-[12px]">
        {/* Logo Kiri: PAUD Nasional (Sehat - Cerdas - Ceria) */}
        <div className="shrink-0 w-[56px] sm:w-[76px] md:w-[88px] print:w-[68px] flex items-center justify-center">
          <img
            src="/images/logo-paud-nasional.png"
            alt="Logo PAUD Sehat Cerdas Ceria"
            className="w-full h-auto object-contain"
          />
        </div>

        {/* Teks Kop Surat Resmi BKB PAUD "GEMBIRA RW. 06" */}
        <div className="flex-1 min-w-0 text-center text-[#0E0E0E] leading-tight">
          <p
            className="text-[9px] sm:text-[11.5px] md:text-[13px] print:text-[11px] font-black tracking-[0.02em] uppercase"
            style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
          >
            BINA KELUARGA BALITA PENDIDIKAN ANAK USIA DINI
          </p>
          <h1
            className="text-[13px] sm:text-[19px] md:text-[23px] print:text-[19px] font-black tracking-[0.01em] uppercase mt-[2px] print:mt-[1px]"
            style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
          >
            BKB PAUD &ldquo;GEMBIRA RW. 06&rdquo;
          </h1>
          <div className="mt-[4px] print:mt-[2px] space-y-[1px] print:space-y-0 text-[9.5px] sm:text-[11.5px] md:text-[12.5px] print:text-[10.5px] print:leading-[14px] font-normal text-[#111827]">
            <p>Sekretariat : JL. Jati V Rt. 008 RW. 006</p>
            <p>Kelurahan Sungai Bambu Kecamatan Tanjung Priok</p>
            <p>Kota Administrasi Jakarta Utara 14330</p>
            <p
              className="italic pt-[1px] print:pt-0"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              Email : paud.gembira06@gmail.com
            </p>
          </div>
        </div>

        {/* Logo Kanan: BKB PAUD Gembira RW 06 Sungai Bambu */}
        <div className="shrink-0 w-[56px] sm:w-[76px] md:w-[88px] print:w-[68px] flex items-center justify-center">
          <img
            src="/images/logo-bkb-paud-gembira.png"
            alt="Logo BKB PAUD Gembira RW 06 Sungai Bambu"
            className="w-full h-auto object-contain"
          />
        </div>
      </div>
    </header>
  );
}
