import { createFeature } from "@webiny/feature/api";
import { OnModelCreatedHandler } from "./OnModelCreatedHandler.js";
import { OnModelCreatedFromHandler } from "./OnModelCreatedFromHandler.js";
import { OnModelUpdatedHandler } from "./OnModelUpdatedHandler.js";
import { OnModelDeletedHandler } from "./OnModelDeletedHandler.js";

export const ModelEventsFeature = createFeature({
    name: "NavigationMenusCms/ModelEvents",
    register(container) {
        container.register(OnModelCreatedHandler);
        container.register(OnModelCreatedFromHandler);
        container.register(OnModelUpdatedHandler);
        container.register(OnModelDeletedHandler);
    }
});
