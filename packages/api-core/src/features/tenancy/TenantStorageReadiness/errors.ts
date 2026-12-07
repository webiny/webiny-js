import { BaseError } from "@webiny/feature/api";

/**
 * What is wrong with a storage that can't take a new tenant:
 * - `unreachable`: the storage doesn't answer.
 * - `notSetUp`: it answers, but the setup it needs (e.g. a managed SQL schema) hasn't run on it.
 */
export type TenantStorageProblem = "unreachable" | "notSetUp";

type TenantStorageNotReadyErrorData = {
    problem: TenantStorageProblem;
    /** Names what is wrong, e.g. "the database is not reachable (connection refused)." */
    reason: string;
};

/** A tenant scope's storage can't take a new tenant's data. */
export class TenantStorageNotReadyError extends BaseError<TenantStorageNotReadyErrorData> {
    override readonly code = "Tenancy/TenantStorage/NotReady" as const;

    private constructor(data: TenantStorageNotReadyErrorData) {
        super({ message: data.reason, data });
    }

    static unreachable(reason: string): TenantStorageNotReadyError {
        return new TenantStorageNotReadyError({ problem: "unreachable", reason });
    }

    static notSetUp(reason: string): TenantStorageNotReadyError {
        return new TenantStorageNotReadyError({ problem: "notSetUp", reason });
    }
}
