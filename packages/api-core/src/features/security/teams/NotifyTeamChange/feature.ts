import { createFeature } from "@webiny/feature/api";
import { NotifyOnTeamCreatedHandler } from "./NotifyOnTeamChangeHandlers.js";
import { NotifyOnTeamDeletedHandler } from "./NotifyOnTeamChangeHandlers.js";
import { NotifyOnTeamUpdatedHandler } from "./NotifyOnTeamChangeHandlers.js";

/** Tells the user's open admin tabs when a team is created, updated or deleted. */
export const NotifyTeamChangeFeature = createFeature({
    name: "NotifyTeamChange",
    register(container) {
        container.register(NotifyOnTeamCreatedHandler);
        container.register(NotifyOnTeamUpdatedHandler);
        container.register(NotifyOnTeamDeletedHandler);
    }
});
