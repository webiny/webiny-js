export type StorageOps = "sqlite" | "postgres" | "supabase" | "planetscale";
export type AiAgent = string | "other";

export interface StandaloneProjectParams {
    storageOps: StorageOps;
    aiAgent: AiAgent;
}
