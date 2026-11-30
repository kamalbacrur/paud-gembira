"use client";

import QRCode from "qrcode";

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Merender QR Code vektor (<svg>) hitam-putih secara sinkron tanpa bergantung pada jaringan luar,
 * sehingga tajam saat dicetak pada PDF rapor & hemat tinta printer.
 */
export function QrCodeSvg({
  value,
  size = 72,
  className = "",
  title = "QR Code Portofolio Hasil Karya Anak",
}: QrCodeSvgProps) {
  const cleanValue = value.trim() || "https://paud-gembira06.netlify.app";
  const qr = QRCode.create(cleanValue, {
    errorCorrectionLevel: "M",
  });

  const moduleCount = qr.modules.size;
  const quietZone = 2;
  const viewSize = moduleCount + quietZone * 2;

  let pathData = "";
  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (qr.modules.get(row, col)) {
        const x = col + quietZone;
        const y = row + quietZone;
        pathData += `M${x},${y}h1v1h-1z`;
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={title}
      className={`bg-white shrink-0 ${className}`}
    >
      <title>{title}</title>
      <rect width={viewSize} height={viewSize} fill="#FFFFFF" />
      <path d={pathData} fill="#0E0E0E" />
    </svg>
  );
}
