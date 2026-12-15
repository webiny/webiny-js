import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuAfterPublishEventHandler } from "./abstractions/index.js";
import type { NavigationMenuAfterPublishPayload } from "./abstractions/index.js";

export class NavigationMenuAfterPublishEvent extends DomainEvent<NavigationMenuAfterPublishPayload> {
    eventType = "navigationMenu.afterPublish" as const;

    getHandlerAbstraction() {
        return NavigationMenuAfterPublishEventHandler;
    }
}
