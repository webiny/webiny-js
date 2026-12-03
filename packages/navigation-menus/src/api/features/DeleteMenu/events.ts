import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuAfterDeleteEventHandler } from "./abstractions.js";
import type { NavigationMenuAfterDeletePayload } from "./abstractions.js";

export class NavigationMenuAfterDeleteEvent extends DomainEvent<NavigationMenuAfterDeletePayload> {
    eventType = "navigationMenu.afterDelete" as const;

    getHandlerAbstraction() {
        return NavigationMenuAfterDeleteEventHandler;
    }
}
