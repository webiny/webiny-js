import type { Knex } from "knex";
import { createAbstraction } from "@webiny/feature/api";
import type { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { RecordUse } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { EntryKey } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { StoredEntryData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { IEntryRow } from "~/domain/EntryRow.js";

interface IReadRowsOptions {
    db?: Knex;
    /* Locks the rows until the end of the transaction. */
    lock?: boolean;
}

export interface ITenantEntries {
    /* Up to `limit` entries that come after `after`, by model and then by id. */
    listKeys(after: EntryKey | null, limit: number): Promise<EntryKey[]>;
    /* The rows of all revisions of these entries, in the order of their keys and versions. */
    readRows(keys: EntryKey[], options?: IReadRowsOptions): Promise<IEntryRow[]>;
    /* The keys of the ones that are there. */
    pickExisting(keys: EntryKey[], db: Knex): Promise<string[]>;
    count(): Promise<number>;
}

/* The entries that the scope's tenant has in the entries table, each one once. */
export const TenantEntries = createAbstraction<ITenantEntries>("Cms/Pg/TenantEntries");

export namespace TenantEntries {
    export type Interface = ITenantEntries;
    export type ReadRowsOptions = IReadRowsOptions;
}

interface IListOutdatedParams {
    /* The last key of the page before, or `null` for the first page. */
    after: string | null;
    limit: number;
}

interface IFindLoopsOptions {
    db?: Knex;
    /* Until the transaction ends, nobody else can move a container. */
    lock?: boolean;
}

interface IContainerLoop {
    /* Every container in it. */
    keys: string[];
    /* The entries that must not be stored, so that there is no loop. */
    refusedKeys: string[];
}

export interface IEntryContainers {
    /*
     * The keys of the containers that each entry is in, by the entry's key. Not the ones that every
     * tenant has without an entry, such as the root folder.
     */
    getContainers(entries: StoredEntryData[]): Promise<Map<string, string[]>>;
    /*
     * The containers that would be inside each other once these entries are stored. Nothing would be
     * above them, so nobody would find them or their permissions.
     */
    findLoops(entries: StoredEntryData[], options?: IFindLoopsOptions): Promise<IContainerLoop[]>;
    /* The keys of the containers in these, at any depth. */
    listContained(keys: string[]): Promise<string[]>;
    /*
     * The keys of the entries with an outdated value from the container they're in, such as the path of a
     * folder, in the order of the keys. For example an entry that was added here, whose container the
     * round has changed.
     */
    listOutdated(params: IListOutdatedParams): Promise<string[]>;
    /* Corrects those values of an entry whose rows are locked. Its search rows are up to the caller. */
    updateOutdated(trx: Knex.Transaction, key: string): Promise<void>;
    /* What is in these containers. Only what has one of `batchKeys` is named. */
    findUses(trx: Knex.Transaction, keys: string[], batchKeys: string[]): Promise<RecordUse[]>;
}

/*
 * Entries that others are in, such as folders. Whoever can open a container can open what is in it, so
 * a move never stores an entry before its container, and never deletes a container that is in use.
 */
export const EntryContainers = createAbstraction<IEntryContainers>("Cms/Pg/EntryContainers");

export namespace EntryContainers {
    export type Interface = IEntryContainers;
    export type FindLoopsOptions = IFindLoopsOptions;
    export type ListOutdatedParams = IListOutdatedParams;
    export type Loop = IContainerLoop;
}

export interface IChangedModelsSync {
    /*
     * One short part of what the storage has to do after a round changed or deleted models, for the
     * entries that were here already. `after` is the `next` of the part before.
     */
    runPart(params: TenantDataWriter.FollowUpParams): Promise<TenantDataWriter.FollowUpResult>;
}

export const ChangedModelsSync = createAbstraction<IChangedModelsSync>("Cms/Pg/ChangedModelsSync");

export namespace ChangedModelsSync {
    export type Interface = IChangedModelsSync;
    export type Params = TenantDataWriter.FollowUpParams;
    export type Return = ReturnType<IChangedModelsSync["runPart"]>;
}
