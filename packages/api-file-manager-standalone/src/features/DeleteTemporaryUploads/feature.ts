import { createFeature } from "@webiny/feature/api";
import { DeleteTemporaryUploadsInputType } from "./DeleteTemporaryUploadsInputType.js";
import { TriggerDeleteTemporaryUploadsHandler } from "./TriggerDeleteTemporaryUploadsHandler.js";

/**
 * Lets the standalone server start deleting old temporary uploads by dispatching a
 * `DeleteTemporaryUploadsEvent`. Register at the root container.
 */
export const DeleteTemporaryUploadsFeature = createFeature({
    name: "FileManagerServer/DeleteTemporaryUploads",
    register: container => {
        container.register(DeleteTemporaryUploadsInputType);
        container.register(TriggerDeleteTemporaryUploadsHandler);
    }
});
