import { createFeature } from "@webiny/feature/api";
import { NotifyOnUserCreatedHandler } from "./NotifyOnUserChangeHandlers.js";
import { NotifyOnUserDeletedHandler } from "./NotifyOnUserChangeHandlers.js";
import { NotifyOnUserUpdatedHandler } from "./NotifyOnUserChangeHandlers.js";

/** Tells the user's open admin tabs when an admin user is created, updated or deleted. */
export const NotifyUserChangeFeature = createFeature({
    name: "NotifyUserChange",
    register(container) {
        container.register(NotifyOnUserCreatedHandler);
        container.register(NotifyOnUserUpdatedHandler);
        container.register(NotifyOnUserDeletedHandler);
    }
});
