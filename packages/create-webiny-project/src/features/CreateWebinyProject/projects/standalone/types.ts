export type StorageOps = "sqlite" | "postgres" | "supabase";
export type AiAgent = string | "other";

export interface StandaloneProjectParams {
    storageOps: StorageOps;
    aiAgent: AiAgent;
}
