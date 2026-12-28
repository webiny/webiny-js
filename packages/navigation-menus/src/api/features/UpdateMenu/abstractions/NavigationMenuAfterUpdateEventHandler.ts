import { createAbstraction } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";

export interface NavigationMenuAfterUpdatePayload {
    menu: NavigationMenu;
    original: NavigationMenu;
}

/** Hook into the menu lifecycle after a menu is updated. */
export const NavigationMenuAfterUpdateEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterUpdatePayload>>
>("NavigationMenus/NavigationMenuAfterUpdateEventHandler");

export namespace NavigationMenuAfterUpdateEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterUpdatePayload>>;
    export type Event = DomainEvent<NavigationMenuAfterUpdatePayload>;
}
