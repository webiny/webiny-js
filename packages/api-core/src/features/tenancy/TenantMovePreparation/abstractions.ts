import { createAbstraction } from "@webiny/feature/api";
import type { BaseError } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Tenant } from "~/types/tenancy.js";

export interface ITenantMovePreparationParams {
    /* It still runs on the storage it moves away from. */
    tenant: Tenant;
    /* The `next` of the part before, or `null` for the first one. */
    after: string | null;
}

export interface ITenantMovePreparationPart {
    /* Where the next part starts, or `null` when everything is done. */
    next: string | null;
}

type TenantMovePreparationError = BaseError<any>;

export interface ITenantMovePreparation {
    readonly id: string;
    /*
     * Does one part of the work. A task can stop between two parts and continue in another process, so
     * each one must be short, and safe to repeat.
     */
    prepare(
        params: ITenantMovePreparationParams
    ): Promise<Result<ITenantMovePreparationPart, TenantMovePreparationError>>;
}

/*
 * What has to be done while a tenant still runs on its old storage, before its data is copied. For
 * root's records about a tenant's data that are filled in later, by asking the storage that the tenant
 * runs on: once it has moved, its old storage is no longer asked. Resolved in root's scope.
 */
export const TenantMovePreparation = createAbstraction<ITenantMovePreparation>(
    "Tenancy/TenantMovePreparation"
);

export namespace TenantMovePreparation {
    export type Interface = ITenantMovePreparation;
    export type Params = ITenantMovePreparationParams;
    export type Error = TenantMovePreparationError;
    export type Return = ReturnType<ITenantMovePreparation["prepare"]>;
}
