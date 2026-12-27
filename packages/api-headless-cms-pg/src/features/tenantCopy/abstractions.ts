import { createAbstraction } from "@webiny/feature/api";
import type { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { EntryCursor } from "~/domain/EntryCursor.js";

export interface ITenantEntries {
    /* Up to `limit` entries that come after `after`, by model and then by id. */
    listCursors(after: EntryCursor | null, limit: number): Promise<EntryCursor[]>;
    /*
     * The revisions of up to `limit` entries, by model. Leaves out an entry once all its revisions have
     * expired. `after` is the `next` of the call before.
     */
    countRevisions(params: TenantDataReader.CountParams): Promise<TenantDataReader.CountResult>;
}

/* The entries that the scope's tenant has in the entries table, each one once. */
export const TenantEntries = createAbstraction<ITenantEntries>("Cms/Pg/TenantEntries");

export namespace TenantEntries {
    export type Interface = ITenantEntries;
    export type CountParams = TenantDataReader.CountParams;
    export type CountResult = TenantDataReader.CountResult;
}
