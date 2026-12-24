import { createAbstraction } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";

export interface NavigationMenuRevisionAfterDeletePayload {
    menuId: string;
    revisionId: string;
}

/** Hook into the menu lifecycle after a menu revision is deleted. */
export const NavigationMenuRevisionAfterDeleteEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuRevisionAfterDeletePayload>>
>("NavigationMenus/NavigationMenuRevisionAfterDeleteEventHandler");

export namespace NavigationMenuRevisionAfterDeleteEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuRevisionAfterDeletePayload>>;
    export type Event = DomainEvent<NavigationMenuRevisionAfterDeletePayload>;
}
