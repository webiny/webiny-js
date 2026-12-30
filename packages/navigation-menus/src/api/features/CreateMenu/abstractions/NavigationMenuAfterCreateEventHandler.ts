import { createAbstraction } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";

export interface NavigationMenuAfterCreatePayload {
    menu: NavigationMenu;
    group: NavigationMenuGroup;
}

/** Hook into the menu lifecycle after a menu is created. */
export const NavigationMenuAfterCreateEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterCreatePayload>>
>("NavigationMenus/NavigationMenuAfterCreateEventHandler");

export namespace NavigationMenuAfterCreateEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterCreatePayload>>;
    export type Event = DomainEvent<NavigationMenuAfterCreatePayload>;
}
