import { createFeature } from "@webiny/feature/api";
import { PendingUploadModel } from "~/domain/pendingUpload/pendingUpload.model.js";
import { PendingUploadModelProvider } from "./shared/PendingUploadModelProvider.js";
import { CreatePendingUploadFeature } from "./CreatePendingUpload/feature.js";
import { GetPendingUploadFeature } from "./GetPendingUpload/feature.js";
import { UpdatePendingUploadFeature } from "./UpdatePendingUpload/feature.js";
import { DeletePendingUploadFeature } from "./DeletePendingUpload/feature.js";
import { ListPendingUploadsFeature } from "./ListPendingUploads/feature.js";

/**
 * Uploads a client sends straight to storage and completes later (`createFileUpload` →
 * `completeFileUpload`), kept in the tenant the file goes to.
 */
export const PendingUploadsFeature = createFeature({
    name: "FileManager/PendingUploads",
    register(container) {
        container.register(PendingUploadModel);
        container.register(PendingUploadModelProvider);
        CreatePendingUploadFeature.register(container);
        GetPendingUploadFeature.register(container);
        UpdatePendingUploadFeature.register(container);
        DeletePendingUploadFeature.register(container);
        ListPendingUploadsFeature.register(container);
    }
});
