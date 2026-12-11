import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { GrantTenantRemovalReason } from "~/api/domain/types.js";

export interface TenantConnectionsFilter {
    tenantId: string;
    // Only this identity's connections; all of the tenant's when left out.
    identityId?: string;
}

/**
 * Takes a tenant off every active connection that covers it, when Webiny takes away what those
 * connections relied on there: the user's record, or the tenant itself. A connection left with no
 * tenant ends. Grants live in root, so they don't go with a deleted tenant's data.
 */
export interface IRemoveTenantFromConnectionsUseCase {
    execute(
        filter: TenantConnectionsFilter,
        reason: GrantTenantRemovalReason
    ): Promise<Result<void, OAuthPersistenceError>>;
}

export const RemoveTenantFromConnectionsUseCase =
    createAbstraction<IRemoveTenantFromConnectionsUseCase>(
        "OAuth/RemoveTenantFromConnectionsUseCase"
    );

export namespace RemoveTenantFromConnectionsUseCase {
    export type Interface = IRemoveTenantFromConnectionsUseCase;
    export type Filter = TenantConnectionsFilter;
}
