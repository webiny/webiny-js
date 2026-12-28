import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuRevisionAfterDeleteEventHandler } from "./abstractions/index.js";
import type { NavigationMenuRevisionAfterDeletePayload } from "./abstractions/index.js";

export class NavigationMenuRevisionAfterDeleteEvent extends DomainEvent<NavigationMenuRevisionAfterDeletePayload> {
    eventType = "navigationMenu.revision.afterDelete" as const;

    getHandlerAbstraction() {
        return NavigationMenuRevisionAfterDeleteEventHandler;
    }
}
