import { createAbstraction } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { PublishMenuOrigin } from "./PublishMenuUseCase.js";

export interface NavigationMenuAfterPublishPayload {
    menu: NavigationMenu;
    origin: PublishMenuOrigin;
    /** The published revision was not the latest one. */
    isRollback: boolean;
}

/** Hook into the menu lifecycle after a menu revision is published. */
export const NavigationMenuAfterPublishEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterPublishPayload>>
>("NavigationMenus/NavigationMenuAfterPublishEventHandler");

export namespace NavigationMenuAfterPublishEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterPublishPayload>>;
    export type Event = DomainEvent<NavigationMenuAfterPublishPayload>;
}
