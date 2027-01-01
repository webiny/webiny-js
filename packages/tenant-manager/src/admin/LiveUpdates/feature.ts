import { createFeature } from "@webiny/feature/admin";
import { LiveUpdates } from "./LiveUpdates.js";
import { LiveUpdatesConnection } from "./LiveUpdatesConnection.js";
import { LiveUpdatesMessages } from "./LiveUpdatesMessages.js";

/* Has to be registered before the websocket connects, or it doesn't know that it did. */
export const LiveUpdatesFeature = createFeature({
    name: "TenantManager/LiveUpdates",
    register(container) {
        container.register(LiveUpdates).inSingletonScope();
        container.register(LiveUpdatesConnection);
        container.register(LiveUpdatesMessages);
    }
});
