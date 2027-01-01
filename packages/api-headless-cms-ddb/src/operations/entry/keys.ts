import { EntryModelPartitionKey } from "~/domain/EntryModelPartitionKey.js";
import { EntryPartitionKey } from "~/domain/EntryPartitionKey.js";
import { EntrySortKey } from "~/domain/EntrySortKey.js";

export interface GSISortKeyParams {
    id: string;
}
export const createGSISortKey = (params: GSISortKeyParams): string => {
    return params.id;
};

export interface ICreateEntryPublishedKeysParams {
    id: string;
    modelId: string;
    expiresAt: number | null;
}

/**
 * The record's keys in the given tenant: the tenant of the storage operation's scope, never the one
 * the record carries.
 */
export const createEntryPublishedKeys = (
    params: ICreateEntryPublishedKeysParams,
    tenant: string
) => {
    const { id, modelId, expiresAt } = params;
    return {
        PK: EntryPartitionKey.from(tenant, id).toString(),
        SK: EntrySortKey.published().toString(),
        GSI1_PK: EntryModelPartitionKey.published(tenant, modelId).toString(),
        GSI1_SK: createGSISortKey(params),
        TYPE: `cms.entry.p`,
        GSI_TENANT: tenant,
        expiresAt
    };
};

export interface ICreateEntryLatestKeysParams {
    id: string;
    modelId: string;
    expiresAt: number | null;
}

/**
 * The record's keys in the given tenant: the tenant of the storage operation's scope, never the one
 * the record carries.
 */
export const createEntryLatestKeys = (params: ICreateEntryLatestKeysParams, tenant: string) => {
    const { id, modelId, expiresAt } = params;
    return {
        PK: EntryPartitionKey.from(tenant, id).toString(),
        SK: EntrySortKey.latest().toString(),
        GSI1_PK: EntryModelPartitionKey.latest(tenant, modelId).toString(),
        GSI1_SK: createGSISortKey(params),
        TYPE: `cms.entry.l`,
        GSI_TENANT: tenant,
        expiresAt
    };
};

export interface ICreateRevisionKeysParams {
    id: string;
    version: number;
    modelId: string;
    expiresAt: number | null;
}

/**
 * The record's keys in the given tenant: the tenant of the storage operation's scope, never the one
 * the record carries.
 */
export const createEntryRevisionKeys = (params: ICreateRevisionKeysParams, tenant: string) => {
    const { id, version, modelId, expiresAt } = params;
    return {
        PK: EntryPartitionKey.from(tenant, id).toString(),
        SK: EntrySortKey.revision(version).toString(),
        GSI1_PK: EntryModelPartitionKey.revisions(tenant, modelId).toString(),
        GSI1_SK: createGSISortKey(params),
        TYPE: `cms.entry`,
        GSI_TENANT: tenant,
        expiresAt
    };
};
