import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { PENDING_UPLOAD_MODEL_ID } from "./constants.js";

/**
 * Uploads a client was given a URL for and hasn't completed yet. Private and in the tenant the
 * file goes to.
 */
class PendingUploadModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: PENDING_UPLOAD_MODEL_ID,
                    name: "File Manager Pending Upload",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    fileId: fields.text().label("File ID").required("File ID is required."),
                    key: fields.text().label("Key").required("Key is required."),
                    name: fields.text().label("Name").required("Name is required."),
                    type: fields.text().label("Type").required("Type is required."),
                    size: fields.number().label("Size"),
                    folderId: fields.text().label("Folder ID"),
                    createdById: fields
                        .text()
                        .label("Created by")
                        .required("Created by is required."),
                    createdAt: fields.number().label("Created at"),
                    expiresAt: fields.number().label("Expires at"),
                    completingAt: fields.number().label("Completing since")
                }))
        ];
    }
}

export const PendingUploadModel = ModelFactory.createImplementation({
    implementation: PendingUploadModelImpl,
    dependencies: []
});
