import { createAbstraction } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";

export interface NavigationMenuGroupAfterSlugChangePayload {
    groupId: string;
    slug: string;
    previousSlug: string;
}

/** Hook into the menu lifecycle after the slug of a menu group changed. */
export const NavigationMenuGroupAfterSlugChangeEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuGroupAfterSlugChangePayload>>
>("NavigationMenus/NavigationMenuGroupAfterSlugChangeEventHandler");

export namespace NavigationMenuGroupAfterSlugChangeEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuGroupAfterSlugChangePayload>>;
    export type Event = DomainEvent<NavigationMenuGroupAfterSlugChangePayload>;
}
