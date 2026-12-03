import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationMenuGroupAfterSlugChangeEventHandler } from "./abstractions.js";
import type { NavigationMenuGroupAfterSlugChangePayload } from "./abstractions.js";

export class NavigationMenuGroupAfterSlugChangeEvent extends DomainEvent<NavigationMenuGroupAfterSlugChangePayload> {
    eventType = "navigationMenuGroup.afterSlugChange" as const;

    getHandlerAbstraction() {
        return NavigationMenuGroupAfterSlugChangeEventHandler;
    }
}
