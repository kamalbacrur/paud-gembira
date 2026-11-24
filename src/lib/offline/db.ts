import Dexie, { type EntityTable } from "dexie";

export interface OfflineSyncItem {
  id?: number;
  clientId: string;
  table: "catatan_anekdot" | "observasi" | "hasil_karya" | "kegiatan_pembelajaran";
  action: "insert" | "update" | "delete";
  payload: Record<string, unknown>;
  status: "pending" | "syncing" | "synced" | "failed";
  createdAt: string;
  updatedAt: string;
}

class PaudGembiraDB extends Dexie {
  syncQueue!: EntityTable<OfflineSyncItem, "id">;

  constructor() {
    super("paud_gembira_offline_db");
    this.version(1).stores({
      syncQueue: "++id, clientId, table, status, createdAt",
    });
  }
}

export const offlineDb = new PaudGembiraDB();
