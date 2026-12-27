import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { PipelineRunner } from "@webiny/data-pipeline";
import type { TenantCopyFailedError } from "./errors.js";
import type { TenantCopySourceNotSupportedError } from "./errors.js";
import type { TenantCopyTargetInUseError } from "./errors.js";
import type { TenantCopyTargetNotSupportedError } from "./errors.js";
import type { TenantCopyTenantNotFoundError } from "./errors.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import type { TenantDataPageParams } from "~/domain/tenancy/TenantDataPage.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import type { Tenant } from "~/types/tenancy.js";

/*
 * Reads one kind of the scope's tenant's data, as it's stored. Registered in the scopes of a storage
 * that tenants can move away from.
 */
export interface ITenantDataReader<TData = unknown> {
    readonly kind: TenantDataKind;
    /* Always in the same order, so a copy that stopped can continue after the last record it wrote. */
    read(params: TenantDataPageParams): Promise<TenantDataPage<TData>>;
}

export const TenantDataReader = createAbstraction<ITenantDataReader<any>>(
    "Tenancy/TenantDataReader"
);

export namespace TenantDataReader {
    export type Interface<TData = unknown> = ITenantDataReader<TData>;
    export type Params = TenantDataPageParams;
    export type Page<TData = unknown> = TenantDataPage<TData>;
}

interface ITenantDataClearResult {
    /* There is more to delete: call it again. */
    hasMore: boolean;
}

/*
 * Writes one kind of the scope's tenant's data. Registered in the scopes of a storage that tenants can
 * move to. No business rules run and no events are published.
 */
export interface ITenantDataWriter<TData = unknown> {
    readonly kind: TenantDataKind;
    /*
     * Deletes the tenant's data of this kind, or a part of it when there is a lot: a copy can stop
     * between two calls, so each one must be short.
     */
    clear(): Promise<ITenantDataClearResult>;
    /* Replaces the records that are already there: a copy that crashed writes its last batch again. */
    write(records: TenantDataRecord<TData>[]): Promise<void>;
    /* The stored items, by the `type` of their records. */
    count(): Promise<Record<string, number>>;
}

export const TenantDataWriter = createAbstraction<ITenantDataWriter<any>>(
    "Tenancy/TenantDataWriter"
);

export namespace TenantDataWriter {
    export type Interface<TData = unknown> = ITenantDataWriter<TData>;
    export type Record<TData = unknown> = TenantDataRecord<TData>;
    export type ClearResult = ITenantDataClearResult;
}

/* Data the storage works out from a kind of data. Rebuilt once all of that kind is written. */
export interface IDerivedTenantData {
    readonly from: TenantDataKind;
    /* Replaces what is there. Safe to repeat. */
    rebuild(): Promise<void>;
}

export const DerivedTenantData = createAbstraction<IDerivedTenantData>("Tenancy/DerivedTenantData");

export namespace DerivedTenantData {
    export type Interface = IDerivedTenantData;
}

export interface ITenantCopyGuardErrors {
    targetInUse: TenantCopyTargetInUseError;
    tenantNotFound: TenantCopyTenantNotFoundError;
}

type TenantCopyGuardError = ITenantCopyGuardErrors[keyof ITenantCopyGuardErrors];

/* Runs right before a copy deletes or replaces anything. */
export interface ITenantCopyGuard {
    /* Fails when the tenant's record names the storage. */
    assertNotInUse(tenantId: string, storage: string): Promise<Result<void, TenantCopyGuardError>>;
}

export const TenantCopyGuard = createAbstraction<ITenantCopyGuard>("Tenancy/TenantCopyGuard");

export namespace TenantCopyGuard {
    export type Interface = ITenantCopyGuard;
    export type Error = TenantCopyGuardError;
    export type Return = ReturnType<ITenantCopyGuard["assertNotInUse"]>;
}

interface ITenantCopyParams {
    tenant: Tenant;
    /* The ids of the storages. */
    source: string;
    target: string;
    /* Where an earlier call stopped. Without it, the copy starts over and replaces what is there. */
    from?: PipelineRunner.Checkpoint;
    /* Records per batch. */
    batchSize?: number;
    /* A batch is written earlier once its records are this large. One record can be larger. */
    maxBatchBytes?: number;
    /* Save the checkpoint here, and answer `stop` to end the call there. */
    afterBatch?(checkpoint: PipelineRunner.Checkpoint): Promise<PipelineRunner.Decision>;
}

export interface ITenantCopierErrors {
    sourceNotSupported: TenantCopySourceNotSupportedError;
    targetNotSupported: TenantCopyTargetNotSupportedError;
    targetInUse: TenantCopyTargetInUseError;
    tenantNotFound: TenantCopyTenantNotFoundError;
    /* Anything else. The copy can continue from the last checkpoint that `afterBatch` got. */
    failed: TenantCopyFailedError;
}

type TenantCopierError = ITenantCopierErrors[keyof ITenantCopierErrors];

export interface ITenantCopier {
    copy(params: ITenantCopyParams): Promise<Result<PipelineRunner.RunResult, TenantCopierError>>;
}

/* Copies a tenant's data to another storage. The tenant's record, and so where it runs, stays as it is. */
export const TenantCopier = createAbstraction<ITenantCopier>("Tenancy/TenantCopier");

export namespace TenantCopier {
    export type Interface = ITenantCopier;
    export type Params = ITenantCopyParams;
    export type Checkpoint = PipelineRunner.Checkpoint;
    export type Decision = PipelineRunner.Decision;
    export type RunResult = PipelineRunner.RunResult;
    export type Error = TenantCopierError;
    export type Return = ReturnType<ITenantCopier["copy"]>;
}
