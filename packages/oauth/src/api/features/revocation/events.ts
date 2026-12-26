import { createAbstraction } from "@webiny/feature/api";
import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { GrantRevocationReason, GrantTenantRemovalReason } from "~/api/domain/types.js";

export interface GrantAfterRevokePayload {
    // The grant as it was before it was revoked: its tenants are the ones it lost.
    grant: Grant;
    reason: GrantRevocationReason;
}

/**
 * A grant ended: its tokens stop working on their next request and its refresh tokens are gone.
 * Published once, by the revocation that ended an active grant.
 */
export class GrantAfterRevokeEvent extends DomainEvent<GrantAfterRevokePayload> {
    eventType = "oauth.grant.afterRevoke" as const;

    getHandlerAbstraction() {
        return GrantAfterRevokeEventHandler;
    }
}

export const GrantAfterRevokeEventHandler = createAbstraction<IEventHandler<GrantAfterRevokeEvent>>(
    "OAuth/GrantAfterRevokeEventHandler"
);

export namespace GrantAfterRevokeEventHandler {
    export type Interface = IEventHandler<GrantAfterRevokeEvent>;
    export type Event = GrantAfterRevokeEvent;
}

export interface GrantAfterTenantRemovePayload {
    // The grant as it was before the tenant was taken off it.
    grant: Grant;
    tenantId: string;
    reason: GrantTenantRemovalReason;
}

/**
 * A tenant was taken off a grant that still covers others: its tokens stop working there and keep
 * working in the rest. Taking off the last tenant revokes the grant instead
 * (`GrantAfterRevokeEvent`).
 */
export class GrantAfterTenantRemoveEvent extends DomainEvent<GrantAfterTenantRemovePayload> {
    eventType = "oauth.grant.afterTenantRemove" as const;

    getHandlerAbstraction() {
        return GrantAfterTenantRemoveEventHandler;
    }
}

export const GrantAfterTenantRemoveEventHandler = createAbstraction<
    IEventHandler<GrantAfterTenantRemoveEvent>
>("OAuth/GrantAfterTenantRemoveEventHandler");

export namespace GrantAfterTenantRemoveEventHandler {
    export type Interface = IEventHandler<GrantAfterTenantRemoveEvent>;
    export type Event = GrantAfterTenantRemoveEvent;
}
