import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const port = process.env.PORT || "3000";

function detectPreferredLanIp() {
  const nets = os.networkInterfaces();
  const preferredIfaces = ["en0", "en1", "wlan0", "eth0"];

  for (const name of preferredIfaces) {
    for (const net of nets[name] ?? []) {
      if (net.family === "IPv4" && !net.internal && net.address) {
        return net.address;
      }
    }
  }

  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === "IPv4" && !net.internal && net.address) {
        return net.address;
      }
    }
  }

  return null;
}

const lanIp = detectPreferredLanIp();
const desktopUrl = `http://localhost:${port}`;
const mobileUrl = lanIp ? `http://${lanIp}:${port}` : null;

console.log("\n============================================================");
console.log("  PAUD Gembira RW 06 — Mode Cek Lokal Realtime (0 Token Netlify)");
console.log("============================================================");
console.log(`  Laptop / Desktop CMS : ${desktopUrl}`);
if (mobileUrl) {
  console.log(`  HP / PWA (1 Wi-Fi)   : ${mobileUrl}`);
  console.log("------------------------------------------------------------");
  console.log("  Scan QR di bawah ini pakai kamera HP untuk langsung buka:");
  try {
    const qrTerminal = await QRCode.toString(mobileUrl, {
      type: "terminal",
      small: true,
    });
    console.log(qrTerminal);
  } catch {
    // Abaikan jika gagal render QR ASCII
  }
} else {
  console.log(
    "  [Info] Belum terdeteksi koneksi Wi-Fi/LAN. Sambungkan Wi-Fi/Hotspot"
  );
  console.log("         agar dapat diakses dari HP.");
}
console.log("============================================================\n");

const nextBin = path.join(
  projectRoot,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "next.cmd" : "next"
);

const child = spawn(nextBin, ["dev", "-H", "0.0.0.0", "-p", port], {
  cwd: projectRoot,
  stdio: "inherit",
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    if (!child.killed) {
      child.kill(sig);
    }
  });
}

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
