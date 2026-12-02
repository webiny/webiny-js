import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuAfterPublishEventHandler } from "./abstractions.js";
import type { NavigationMenuAfterPublishPayload } from "./abstractions.js";

export class NavigationMenuAfterPublishEvent extends DomainEvent<NavigationMenuAfterPublishPayload> {
    eventType = "navigationMenu.afterPublish" as const;

    getHandlerAbstraction() {
        return NavigationMenuAfterPublishEventHandler;
    }
}
