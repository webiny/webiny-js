import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import type { CreateFileData } from "@webiny/sdk";
import type { UploadedFileDto } from "~/admin/domain/types.js";
import { FileUploadGateway as GatewayAbstraction } from "./abstractions.js";

// Only what the page needs back.
const FILE_FIELDS = ["id", "name"];
const ROOT_FOLDER_ID = "root";

/*
 * The same SDK call File Manager's uploader makes: a presigned upload (multipart for big files),
 * then the file's record, so the project's upload settings and modifiers apply as for any upload.
 */
class SdkFileUploadGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private sdk: WebinySdk.Interface) {}

    async upload(params: GatewayAbstraction.UploadParams): Promise<UploadedFileDto> {
        const { file } = params;
        const data: CreateFileData = {
            name: file.name,
            type: file.type || "application/octet-stream",
            size: file.size,
            location: { folderId: params.folderId || ROOT_FOLDER_ID }
        };

        try {
            const result = await this.sdk.fileManager.createFile({
                file,
                data,
                fields: FILE_FIELDS,
                onProgress: params.onProgress
            });
            if (result.isFail()) {
                throw GatewayError.from(result.error);
            }
            return { id: result.value.id, name: result.value.name };
        } catch (error) {
            throw GatewayError.from(error);
        }
    }
}

export const SdkFileUploadGateway = GatewayAbstraction.createImplementation({
    implementation: SdkFileUploadGatewayImpl,
    dependencies: [WebinySdk]
});
