import { createFeature } from "@webiny/feature/api";
import { OnMenuPublished } from "./OnMenuPublished.js";
import { OnMenuUnpublished } from "./OnMenuUnpublished.js";
import { OnMenuDeleted } from "./OnMenuDeleted.js";
import { OnMenuRevisionDeleted } from "./OnMenuRevisionDeleted.js";
import { OnGroupSlugChanged } from "./OnGroupSlugChanged.js";
import { OnSettingsUpdated } from "./OnSettingsUpdated.js";

export const BuildTriggersFeature = createFeature({
    name: "NavigationMenus/BuildTriggers",
    register(container) {
        container.register(OnMenuPublished);
        container.register(OnMenuUnpublished);
        container.register(OnMenuDeleted);
        container.register(OnMenuRevisionDeleted);
        container.register(OnGroupSlugChanged);
        container.register(OnSettingsUpdated);
    }
});
