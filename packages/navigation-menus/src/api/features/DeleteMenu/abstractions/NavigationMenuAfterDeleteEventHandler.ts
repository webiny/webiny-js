import { createAbstraction } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";

export interface NavigationMenuAfterDeletePayload {
    menuId: string;
    groupId: string;
    /** The deleted menu was the root of its group; the group is deleted with it. */
    wasRoot: boolean;
}

/** Hook into the menu lifecycle after a menu is deleted. */
export const NavigationMenuAfterDeleteEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterDeletePayload>>
>("NavigationMenus/NavigationMenuAfterDeleteEventHandler");

export namespace NavigationMenuAfterDeleteEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterDeletePayload>>;
    export type Event = DomainEvent<NavigationMenuAfterDeletePayload>;
}
