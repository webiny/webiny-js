import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { AUTHORIZATION_REQUEST_MODEL_ID } from "~/api/domain/constants.js";

class AuthorizationRequestModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: AUTHORIZATION_REQUEST_MODEL_ID,
                    name: "OAuth Authorization Request",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    clientId: fields.text().label("Client ID").required("Client ID is required."),
                    redirectUri: fields
                        .text()
                        .label("Redirect URI")
                        .required("Redirect URI is required."),
                    state: fields.text().label("State"),
                    codeChallenge: fields
                        .text()
                        .label("Code challenge")
                        .required("Code challenge is required."),
                    codeChallengeMethod: fields.text().label("Code challenge method"),
                    scope: fields.text().label("Scope"),
                    // The resource the token is for (RFC 8707), its `aud`.
                    resource: fields.text().label("Resource"),
                    issuer: fields.text().label("Issuer"),
                    createdAt: fields.number().label("Created at"),
                    expiresAt: fields.number().label("Expires at")
                }))
        ];
    }
}

export const AuthorizationRequestModel = ModelFactory.createImplementation({
    implementation: AuthorizationRequestModelImpl,
    dependencies: []
});
