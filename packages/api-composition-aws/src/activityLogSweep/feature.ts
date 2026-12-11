import { createFeature } from "@webiny/feature/api";
import { ActivityLogSweepEventBridgeHandler } from "./ActivityLogSweepEventBridgeHandler.js";

/**
 * Lets the weekly EventBridge rule start the activity log's stale-value sweep. Register at the root
 * container, with the other inbound EventBridge handlers.
 */
export const ActivityLogSweepEventBridgeFeature = createFeature({
    name: "ActivityLogSweepEventBridgeFeature",
    register(container) {
        container.register(ActivityLogSweepEventBridgeHandler);
    }
});
