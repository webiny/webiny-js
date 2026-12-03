import { createFeature } from "@webiny/feature/api";
import { OnMenuPublished } from "./OnMenuPublished.js";
import { OnMenuUnpublished } from "./OnMenuUnpublished.js";
import { OnMenuDeleted } from "./OnMenuDeleted.js";
import { OnGroupSlugChanged } from "./OnGroupSlugChanged.js";

export const BuildTriggersFeature = createFeature({
    name: "NavigationMenus/BuildTriggers",
    register(container) {
        container.register(OnMenuPublished);
        container.register(OnMenuUnpublished);
        container.register(OnMenuDeleted);
        container.register(OnGroupSlugChanged);
    }
});
