import { createFeature } from "@webiny/feature/api";
import { RequestFileUploadUseCase } from "./RequestFileUploadUseCase.js";
import { CheckFileUploadRequestUseCase } from "./CheckFileUploadRequestUseCase.js";
import { OpenFileUploadRequestUseCase } from "./OpenFileUploadRequestUseCase.js";
import { CompleteFileUploadRequestUseCase } from "./CompleteFileUploadRequestUseCase.js";

/**
 * An agent hands the person a link to Admin's upload page, the person uploads the file there, and
 * the agent picks it up. Needs `FileUploadRequestsFeature`.
 */
export const FileUploadHandoffFeature = createFeature({
    name: "Mcp/FileUploadHandoff",
    register(container) {
        container.register(RequestFileUploadUseCase);
        container.register(CheckFileUploadRequestUseCase);
        container.register(OpenFileUploadRequestUseCase);
        container.register(CompleteFileUploadRequestUseCase);
    }
});
