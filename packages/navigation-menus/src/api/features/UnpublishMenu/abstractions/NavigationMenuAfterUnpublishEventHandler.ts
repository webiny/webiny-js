import { createAbstraction } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";

export interface NavigationMenuAfterUnpublishPayload {
    menu: NavigationMenu;
}

/** Hook into the menu lifecycle after a menu is unpublished. */
export const NavigationMenuAfterUnpublishEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterUnpublishPayload>>
>("NavigationMenus/NavigationMenuAfterUnpublishEventHandler");

export namespace NavigationMenuAfterUnpublishEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterUnpublishPayload>>;
    export type Event = DomainEvent<NavigationMenuAfterUnpublishPayload>;
}
