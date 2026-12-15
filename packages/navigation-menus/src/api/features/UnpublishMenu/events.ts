import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuAfterUnpublishEventHandler } from "./abstractions/index.js";
import type { NavigationMenuAfterUnpublishPayload } from "./abstractions/index.js";

export class NavigationMenuAfterUnpublishEvent extends DomainEvent<NavigationMenuAfterUnpublishPayload> {
    eventType = "navigationMenu.afterUnpublish" as const;

    getHandlerAbstraction() {
        return NavigationMenuAfterUnpublishEventHandler;
    }
}
