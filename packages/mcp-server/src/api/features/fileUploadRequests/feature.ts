import { createFeature } from "@webiny/feature/api";
import { FileUploadRequestModel } from "~/api/models/FileUploadRequestModel.js";
import { FileUploadRequestModelProvider } from "./shared/FileUploadRequestModelProvider.js";
import { CreateFileUploadRequestFeature } from "./createFileUploadRequest/feature.js";
import { GetFileUploadRequestFeature } from "./getFileUploadRequest/feature.js";
import { UpdateFileUploadRequestFeature } from "./updateFileUploadRequest/feature.js";
import { ListFileUploadRequestsFeature } from "./listFileUploadRequests/feature.js";

/**
 * Agents' requests for a person to upload a file in Admin. Every operation reads and writes them in
 * the root tenant.
 */
export const FileUploadRequestsFeature = createFeature({
    name: "Mcp/FileUploadRequests",
    register(container) {
        container.register(FileUploadRequestModel);
        container.register(FileUploadRequestModelProvider);
        CreateFileUploadRequestFeature.register(container);
        GetFileUploadRequestFeature.register(container);
        UpdateFileUploadRequestFeature.register(container);
        ListFileUploadRequestsFeature.register(container);
    }
});
