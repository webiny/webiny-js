import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuAfterDeleteEventHandler } from "./abstractions/index.js";
import type { NavigationMenuAfterDeletePayload } from "./abstractions/index.js";

export class NavigationMenuAfterDeleteEvent extends DomainEvent<NavigationMenuAfterDeletePayload> {
    eventType = "navigationMenu.afterDelete" as const;

    getHandlerAbstraction() {
        return NavigationMenuAfterDeleteEventHandler;
    }
}
