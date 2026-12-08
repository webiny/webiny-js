import { createFeature } from "@webiny/feature/admin";
import { UploadFileUseCase as UploadAbstraction } from "./abstractions.js";
import { SdkFileUploadGateway } from "./SdkFileUploadGateway.js";
import { UploadFileUseCase } from "./UploadFileUseCase.js";

export const FileUploadFeature = createFeature({
    name: "Mcp/FileUpload",
    register(container) {
        container.register(SdkFileUploadGateway).inSingletonScope();
        container.register(UploadFileUseCase);
    },
    resolve(container) {
        return {
            upload: container.resolve(UploadAbstraction)
        };
    }
});
