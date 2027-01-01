import type { CatchUpConflictData } from "@webiny/api-core/domain/tenancy/CatchUpConflict.js";
import type { TenantCopyProgressData } from "@webiny/api-core/domain/tenancy/TenantCopyProgress.js";
import type { UnrecognisedRecordsData } from "@webiny/api-core/domain/tenancy/UnrecognisedRecords.js";

/*
 * - `running`: its task works on it, before the switch or after it.
 * - `failed`: root can try again. If the tenant was switched, it stays on its new storage.
 * - `canceled`: root ended it before the switch.
 * - `finished`: the new storage has everything.
 */
export type TenantMoveStatus = "running" | "failed" | "canceled" | "finished";

/*
 * - `check`: that the new storage can take the tenant's data.
 * - `copy`: all of the data.
 * - `verify`: that the content of every record is what was copied.
 * - `access`: users, roles and keys are compared with the old storage once more.
 * - `switch`: the tenant runs on the new storage from now on.
 * - `catchUp`: what still changed on the old storage is carried over.
 */
export type TenantMoveStepName = "check" | "copy" | "verify" | "access" | "switch" | "catchUp";

export interface TenantMoveStep {
    name: TenantMoveStepName;
    startedOn: string;
    finishedOn: string | null;
}

/* What root should know about a copy. None of it keeps the tenant from being switched. */
export interface TenantMoveReport {
    /* Records on the old storage that aren't in the copy, because no part of Webiny knows them. */
    unrecognised: UnrecognisedRecordsData;
    /* The ids of models that no longer exist, but have entries. The entries were copied. */
    missingModels: string[];
}

export interface TenantMoveRoundChanges {
    /* The id of the kind of data. */
    kind: string;
    added: number;
    changed: number;
    deleted: number;
}

/* What was carried over at once after the switch. */
export interface TenantMoveRound {
    startedOn: string;
    finishedOn: string;
    /* A kind without changes is left out. */
    changes: TenantMoveRoundChanges[];
}

export interface TenantMoveConflicts {
    count: number;
    first: CatchUpConflictData[];
}

export interface TenantMoveFailure {
    code: string;
    message: string;
}

/* What is saved about a move for a person to see. Plain JSON. */
export interface TenantMoveDetails {
    id: string;
    tenantId: string;
    /* The ids of the storages. */
    source: string;
    target: string;
    startedOn: string;
    switchedOn: string | null;
    finishedOn: string | null;
    /* The ones it got to, in order. The last one is where it is, or where it ended. */
    steps: TenantMoveStep[];
    /* Of each kind of data that was counted so far. */
    copied: TenantCopyProgressData[];
    report: TenantMoveReport | null;
    /* The last ones. */
    rounds: TenantMoveRound[];
    /* Of all rounds. */
    roundCount: number;
    /* What was changed on both storages. The new one keeps its version. */
    conflicts: TenantMoveConflicts;
    error: TenantMoveFailure | null;
}

export interface TenantMoveRecord extends TenantMoveDetails {
    status: TenantMoveStatus;
    /*
     * When a person last did something about it: started it, tried it again, or canceled it. Of two
     * answers about the same move, the one with an earlier time is outdated.
     */
    requestedOn: string;
}
