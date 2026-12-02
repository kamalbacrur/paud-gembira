import net from "node:net";
import os from "node:os";
import path from "node:path";
import { execSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

function isPortAvailable(portToCheck) {
  return new Promise((resolve) => {
    const tester = net
      .createServer()
      .once("error", () => resolve(false))
      .once("listening", () => {
        tester.close(() => resolve(true));
      })
      .listen(portToCheck, "0.0.0.0");
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function stopStaleNextServerOnPort(targetPort) {
  if (process.platform === "win32") return;
  try {
    const rawPids = execSync(`lsof -ti tcp:${targetPort}`, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (!rawPids) return;

    const pids = rawPids
      .split(/\s+/)
      .map((s) => Number(s))
      .filter((n) => Number.isFinite(n) && n > 0 && n !== process.pid);

    let stoppedAny = false;
    for (const pid of pids) {
      try {
        const cmd = execSync(`ps -p ${pid} -o command=`, {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }).toLowerCase();

        if (
          cmd.includes("next-server") ||
          cmd.includes("next dev") ||
          cmd.includes("paud_gembira")
        ) {
          process.kill(pid, "SIGTERM");
          stoppedAny = true;
        }
      } catch {
        // Abaikan jika proses sudah berhenti
      }
    }

    if (stoppedAny) {
      console.log(
        `\n[Info] Menutup server Next.js lama di port ${targetPort} agar sesi baru berjalan bersih...`
      );
      await sleep(700);
    }
  } catch {
    // Abaikan jika tidak ada proses di port tersebut
  }
}

async function resolveOpenPort(preferredPort) {
  if (await isPortAvailable(preferredPort)) {
    return preferredPort;
  }

  // Jika tertahan oleh sesi `npm run dev` sebelumnya, hentikan otomatis terlebih dahulu
  await stopStaleNextServerOnPort(preferredPort);
  if (await isPortAvailable(preferredPort)) {
    return preferredPort;
  }

  // Jika port 3000 dipakai aplikasi lain, cari port kosong berikutnya secara otomatis
  for (let candidate = preferredPort + 1; candidate <= preferredPort + 15; candidate += 1) {
    if (await isPortAvailable(candidate)) {
      console.log(
        `\n[Info] Port ${preferredPort} sedang dipakai aplikasi lain, otomatis beralih ke port ${candidate}.`
      );
      return candidate;
    }
  }
  return preferredPort;
}

function detectPreferredLanIp() {
  const nets = os.networkInterfaces();
  const preferredIfaces = ["en0", "en1", "wlan0", "eth0"];

  for (const name of preferredIfaces) {
    for (const netItem of nets[name] ?? []) {
      if (netItem.family === "IPv4" && !netItem.internal && netItem.address) {
        return netItem.address;
      }
    }
  }

  for (const entries of Object.values(nets)) {
    for (const netItem of entries ?? []) {
      if (netItem.family === "IPv4" && !netItem.internal && netItem.address) {
        return netItem.address;
      }
    }
  }

  return null;
}

const preferredPort = Number(process.env.PORT || "3000");
const activePort = await resolveOpenPort(preferredPort);
const portStr = String(activePort);

const lanIp = detectPreferredLanIp();
const desktopUrl = `http://localhost:${portStr}`;
const mobileUrl = lanIp ? `http://${lanIp}:${portStr}` : null;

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

const child = spawn(nextBin, ["dev", "-H", "0.0.0.0", "-p", portStr], {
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
