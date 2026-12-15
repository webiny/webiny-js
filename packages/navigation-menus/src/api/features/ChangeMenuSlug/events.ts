import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuGroupAfterSlugChangeEventHandler } from "./abstractions/index.js";
import type { NavigationMenuGroupAfterSlugChangePayload } from "./abstractions/index.js";

export class NavigationMenuGroupAfterSlugChangeEvent extends DomainEvent<NavigationMenuGroupAfterSlugChangePayload> {
    eventType = "navigationMenuGroup.afterSlugChange" as const;

    getHandlerAbstraction() {
        return NavigationMenuGroupAfterSlugChangeEventHandler;
    }
}
