import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuAfterUpdateEventHandler } from "./abstractions.js";
import type { NavigationMenuAfterUpdatePayload } from "./abstractions.js";

export class NavigationMenuAfterUpdateEvent extends DomainEvent<NavigationMenuAfterUpdatePayload> {
    eventType = "navigationMenu.afterUpdate" as const;

    getHandlerAbstraction() {
        return NavigationMenuAfterUpdateEventHandler;
    }
}
