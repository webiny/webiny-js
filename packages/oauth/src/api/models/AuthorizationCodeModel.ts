import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { AUTHORIZATION_CODE_MODEL_ID } from "~/api/domain/constants.js";

class AuthorizationCodeModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: AUTHORIZATION_CODE_MODEL_ID,
                    name: "OAuth Authorization Code",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    grantId: fields.text().label("Grant ID").required("Grant ID is required."),
                    tenant: fields.text().label("Tenant").required("Tenant is required."),
                    clientId: fields.text().label("Client ID").required("Client ID is required."),
                    redirectUri: fields
                        .text()
                        .label("Redirect URI")
                        .required("Redirect URI is required."),
                    codeChallenge: fields
                        .text()
                        .label("Code challenge")
                        .required("Code challenge is required."),
                    codeChallengeMethod: fields.text().label("Code challenge method"),
                    createdAt: fields.number().label("Created at"),
                    expiresAt: fields.number().label("Expires at"),
                    usedAt: fields.number().label("Used at")
                }))
        ];
    }
}

export const AuthorizationCodeModel = ModelFactory.createImplementation({
    implementation: AuthorizationCodeModelImpl,
    dependencies: []
});
