import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { NavigationSettingsAfterUpdateEventHandler } from "./abstractions.js";
import type { NavigationSettingsAfterUpdatePayload } from "./abstractions.js";

export class NavigationSettingsAfterUpdateEvent extends DomainEvent<NavigationSettingsAfterUpdatePayload> {
    eventType = "navigationSettings.afterUpdate" as const;

    getHandlerAbstraction() {
        return NavigationSettingsAfterUpdateEventHandler;
    }
}
