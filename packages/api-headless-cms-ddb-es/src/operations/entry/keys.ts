import { EntryPartitionKey } from "@webiny/api-headless-cms-ddb/domain/EntryPartitionKey.js";
import { EntrySortKey } from "@webiny/api-headless-cms-ddb/domain/EntrySortKey.js";

export interface ICreateEntryPublishedKeysParams {
    id: string;
}

/**
 * The tenant is passed separately from the record: it is the storage scope's tenant, never one read
 * off the record.
 */
export const createEntryPublishedKeys = (
    params: ICreateEntryPublishedKeysParams,
    tenant: string
) => {
    const { id } = params;
    return {
        PK: EntryPartitionKey.from(tenant, id).toString(),
        SK: EntrySortKey.published().toString(),
        TYPE: `cms.entry.p`,
        GSI_TENANT: tenant
    };
};

export interface ICreateEntryLatestKeysParams {
    id: string;
}

export const createEntryLatestKeys = (params: ICreateEntryLatestKeysParams, tenant: string) => {
    const { id } = params;
    return {
        PK: EntryPartitionKey.from(tenant, id).toString(),
        SK: EntrySortKey.latest().toString(),
        TYPE: `cms.entry.l`,
        GSI_TENANT: tenant
    };
};

export interface ICreateRevisionKeysParams {
    id: string;
    version: number;
}

export const createEntryRevisionKeys = (params: ICreateRevisionKeysParams, tenant: string) => {
    const { id, version } = params;
    return {
        PK: EntryPartitionKey.from(tenant, id).toString(),
        SK: EntrySortKey.revision(version).toString(),
        TYPE: `cms.entry`,
        GSI_TENANT: tenant
    };
};
