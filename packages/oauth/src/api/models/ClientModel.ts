import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { CLIENT_MODEL_ID } from "~/api/domain/constants.js";

class ClientModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: CLIENT_MODEL_ID,
                    name: "OAuth Client",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    name: fields.text().label("Name").required("Name is required."),
                    registration: fields
                        .text()
                        .label("Registration")
                        .required("Registration is required."),
                    redirectUris: fields.json().label("Redirect URIs"),
                    grantTypes: fields.json().label("Grant types"),
                    tokenEndpointAuthMethod: fields
                        .text()
                        .label("Token endpoint auth method")
                        .required("Token endpoint auth method is required."),
                    // The SHA-256 of the secret, never the secret.
                    secretHash: fields.text().label("Secret hash"),
                    logoUri: fields.text().label("Logo URI"),
                    clientUri: fields.text().label("Client URI"),
                    createdAt: fields.number().label("Created at"),
                    // Until a user approves a self-registered client; empty once one has.
                    expiresAt: fields.number().label("Expires at")
                }))
        ];
    }
}

export const ClientModel = ModelFactory.createImplementation({
    implementation: ClientModelImpl,
    dependencies: []
});
