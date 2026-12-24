import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuAfterCreateEventHandler } from "./abstractions/index.js";
import type { NavigationMenuAfterCreatePayload } from "./abstractions/index.js";

export class NavigationMenuAfterCreateEvent extends DomainEvent<NavigationMenuAfterCreatePayload> {
    eventType = "navigationMenu.afterCreate" as const;

    getHandlerAbstraction() {
        return NavigationMenuAfterCreateEventHandler;
    }
}
