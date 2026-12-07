"use client";

import { useEffect, useState } from "react";

const WIB_TZ = "Asia/Jakarta";

export function getWibGreeting(date?: Date): string {
  if (typeof window === "undefined" && !date) return "Selamat datang";
  const target = date ?? new Date();
  const hourStr = new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TZ,
    hour: "2-digit",
    hour12: false,
  }).format(target);
  const hour = Number(hourStr);

  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

export function getWibDateLong(date?: Date): string {
  if (typeof window === "undefined" && !date) return "";
  const target = date ?? new Date();
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(target);
}

export function getWibDateShort(date?: Date): string {
  if (typeof window === "undefined" && !date) return "";
  const target = date ?? new Date();
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(target);
}

export function getWibTime(date?: Date): string {
  if (typeof window === "undefined" && !date) return "";
  const target = date ?? new Date();
  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(target);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "08";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hh}.${mm}`;
}

export function getWibHtmlTime(date?: Date): string {
  if (typeof window === "undefined" && !date) return "08:00";
  const target = date ?? new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: WIB_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(target);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "08";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hh}:${mm}`;
}

export function formatIsoDateToId(iso?: string): string {
  if (!iso) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) return iso;
  const [y, m, d] = iso.trim().split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(utcDate);
}

/**
 * Format tanggal lahir resmi Indonesia tanpa nama hari dan dengan nama bulan lengkap
 * Contoh: "2021-10-20" -> "20 Oktober 2021"
 */
export function formatIsoDateLongNoDay(iso?: string): string {
  if (!iso) return "";
  const trimmed = iso.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return iso;
  const [y, m, d] = trimmed.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TZ,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(utcDate);
}

export function getWibIsoDate(date?: Date): string {
  if (typeof window === "undefined" && !date) return "2026-01-01";
  const target = date ?? new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: WIB_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(target);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function getWibDateTimeLabel(date?: Date): string {
  if (typeof window === "undefined" && !date) return "";
  return `${getWibDateShort(date)}, ${getWibTime(date)} WIB`;
}

export function useWibClock() {
  const [clock, setClock] = useState({
    greeting: "Selamat datang",
    dateLong: "",
    dateShort: "",
    time: "",
  });

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setClock({
        greeting: getWibGreeting(now),
        dateLong: getWibDateLong(now),
        dateShort: getWibDateShort(now),
        time: getWibTime(now),
      });
    };

    const immediate = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 30_000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(interval);
    };
  }, []);

  return clock;
}
