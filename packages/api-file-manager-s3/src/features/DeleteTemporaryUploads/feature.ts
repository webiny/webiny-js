import { createFeature } from "@webiny/feature/api";
import { DeleteTemporaryUploadsEventBridgeHandler } from "./DeleteTemporaryUploadsEventBridgeHandler.js";

/**
 * Lets the daily EventBridge rule start the task that deletes old temporary uploads. Register at
 * the root container, with the other inbound EventBridge handlers.
 */
export const DeleteTemporaryUploadsEventBridgeFeature = createFeature({
    name: "FileManagerS3/DeleteTemporaryUploadsEventBridge",
    register(container) {
        container.register(DeleteTemporaryUploadsEventBridgeHandler);
    }
});
