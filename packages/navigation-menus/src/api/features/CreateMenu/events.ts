import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuAfterCreateEventHandler } from "./abstractions.js";
import type { NavigationMenuAfterCreatePayload } from "./abstractions.js";

export class NavigationMenuAfterCreateEvent extends DomainEvent<NavigationMenuAfterCreatePayload> {
    eventType = "navigationMenu.afterCreate" as const;

    getHandlerAbstraction() {
        return NavigationMenuAfterCreateEventHandler;
    }
}
