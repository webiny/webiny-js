import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { FILE_UPLOAD_REQUEST_MODEL_ID } from "~/api/domain/constants.js";

/**
 * Agents' requests for a person to upload a file in Admin. Private, and kept in the root tenant
 * like the OAuth records whose grants they belong to; `tenant` says where the file goes.
 */
class FileUploadRequestModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: FILE_UPLOAD_REQUEST_MODEL_ID,
                    name: "MCP File Upload Request",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    grantId: fields.text().label("Grant ID").required("Grant ID is required."),
                    clientId: fields.text().label("Client ID"),
                    clientName: fields.text().label("Client name"),
                    tenant: fields.text().label("Tenant").required("Tenant is required."),
                    identityId: fields
                        .text()
                        .label("Identity ID")
                        .required("Identity ID is required."),
                    name: fields.text().label("Name"),
                    folderId: fields.text().label("Folder ID"),
                    note: fields.longText().label("Note"),
                    status: fields.text().label("Status").required("Status is required."),
                    fileId: fields.text().label("File ID"),
                    createdAt: fields.number().label("Created at"),
                    expiresAt: fields.number().label("Expires at")
                }))
        ];
    }
}

export const FileUploadRequestModel = ModelFactory.createImplementation({
    implementation: FileUploadRequestModelImpl,
    dependencies: []
});
