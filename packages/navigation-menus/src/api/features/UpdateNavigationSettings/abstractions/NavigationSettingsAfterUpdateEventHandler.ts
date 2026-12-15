import { createAbstraction } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";

export interface NavigationSettingsAfterUpdatePayload {
    settings: NavigationSettings;
    /** The settings before the write. */
    original: NavigationSettings;
}

/** Hook into the settings lifecycle after the navigation settings are updated. */
export const NavigationSettingsAfterUpdateEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationSettingsAfterUpdatePayload>>
>("NavigationMenus/NavigationSettingsAfterUpdateEventHandler");

export namespace NavigationSettingsAfterUpdateEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationSettingsAfterUpdatePayload>>;
    export type Event = DomainEvent<NavigationSettingsAfterUpdatePayload>;
}
