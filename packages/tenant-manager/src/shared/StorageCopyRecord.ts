import type { UnrecognisedRecordsData } from "@webiny/api-core/domain/tenancy/UnrecognisedRecords.js";
import type { StorageCopyStatusValue } from "./StorageCopyStatus.js";

/* What root should know about a finished copy. Neither keeps it from being used. */
export interface StorageCopyReport {
    /* Records on the old storage that aren't in the copy, because no part of Webiny knows them. */
    unrecognised: UnrecognisedRecordsData;
    /* The ids of models that no longer exist, but have entries. The entries were copied. */
    missingModels: string[];
}

export interface StorageCopyFailure {
    code: string;
    message: string;
}

/* Plain JSON. */
export interface StorageCopyRecord {
    id: string;
    tenantId: string;
    /* The ids of the storages. */
    source: string;
    target: string;
    status: StorageCopyStatusValue;
    startedOn: string;
    finishedOn: string | null;
    switchedOn: string | null;
    error: StorageCopyFailure | null;
    report: StorageCopyReport | null;
}
