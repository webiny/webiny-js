import { createFeature } from "@webiny/feature/api";
import { S3GetUploadPayloadUseCase } from "./S3GetUploadPayloadUseCase.js";

export const GetUploadPayloadFeature = createFeature({
    name: "FileManagerS3/GetUploadPayload",
    register(container) {
        container.register(S3GetUploadPayloadUseCase);
    }
});
