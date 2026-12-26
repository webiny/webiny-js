import { createAbstraction } from "@webiny/feature/api";
import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { Grant } from "~/api/domain/Grant.js";

export interface GrantAfterApprovePayload {
    // The new grant: the client, the user who approved it and the tenants they ticked.
    grant: Grant;
}

/** A user approved a client on the consent screen or the Device page. */
export class GrantAfterApproveEvent extends DomainEvent<GrantAfterApprovePayload> {
    eventType = "oauth.grant.afterApprove" as const;

    getHandlerAbstraction() {
        return GrantAfterApproveEventHandler;
    }
}

export const GrantAfterApproveEventHandler = createAbstraction<
    IEventHandler<GrantAfterApproveEvent>
>("OAuth/GrantAfterApproveEventHandler");

export namespace GrantAfterApproveEventHandler {
    export type Interface = IEventHandler<GrantAfterApproveEvent>;
    export type Event = GrantAfterApproveEvent;
}
