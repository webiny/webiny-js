import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { DEVICE_AUTHORIZATION_MODEL_ID } from "~/api/domain/constants.js";

class DeviceAuthorizationModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: DEVICE_AUTHORIZATION_MODEL_ID,
                    name: "OAuth Device Authorization",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    userCode: fields.text().label("User code").required("User code is required."),
                    clientId: fields.text().label("Client ID").required("Client ID is required."),
                    scope: fields.text().label("Scope"),
                    // The resource the token is for (RFC 8707), its `aud`.
                    resource: fields.text().label("Resource"),
                    status: fields.text().label("Status").required("Status is required."),
                    grantId: fields.text().label("Grant ID"),
                    tenant: fields.text().label("Tenant"),
                    interval: fields.number().label("Interval"),
                    lastPolledAt: fields.number().label("Last polled at"),
                    createdAt: fields.number().label("Created at"),
                    expiresAt: fields.number().label("Expires at")
                }))
        ];
    }
}

export const DeviceAuthorizationModel = ModelFactory.createImplementation({
    implementation: DeviceAuthorizationModelImpl,
    dependencies: []
});
