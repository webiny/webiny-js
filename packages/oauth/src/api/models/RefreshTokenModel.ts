import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";

class RefreshTokenModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: REFRESH_TOKEN_MODEL_ID,
                    name: "OAuth Refresh Token",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    grantId: fields.text().label("Grant ID").required("Grant ID is required."),
                    tenant: fields.text().label("Tenant").required("Tenant is required."),
                    clientId: fields.text().label("Client ID").required("Client ID is required."),
                    status: fields.text().label("Status").required("Status is required."),
                    createdAt: fields.number().label("Created at"),
                    expiresAt: fields.number().label("Expires at"),
                    rotatedAt: fields.number().label("Rotated at")
                }))
        ];
    }
}

export const RefreshTokenModel = ModelFactory.createImplementation({
    implementation: RefreshTokenModelImpl,
    dependencies: []
});
