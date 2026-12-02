import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuAfterUnpublishEventHandler } from "./abstractions.js";
import type { NavigationMenuAfterUnpublishPayload } from "./abstractions.js";

export class NavigationMenuAfterUnpublishEvent extends DomainEvent<NavigationMenuAfterUnpublishPayload> {
    eventType = "navigationMenu.afterUnpublish" as const;

    getHandlerAbstraction() {
        return NavigationMenuAfterUnpublishEventHandler;
    }
}
