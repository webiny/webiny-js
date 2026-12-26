import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { SIGNING_KEY_MODEL_ID } from "~/api/domain/constants.js";

class SigningKeyModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: SIGNING_KEY_MODEL_ID,
                    name: "OAuth Signing Key",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    algorithm: fields.text().label("Algorithm").required("Algorithm is required."),
                    publicJwk: fields.json().label("Public JWK"),
                    // The private JWK, encrypted with the deployment's encryption key.
                    privateKey: fields
                        .text()
                        .label("Private key")
                        .required("Private key is required."),
                    createdAt: fields.number().label("Created at")
                }))
        ];
    }
}

export const SigningKeyModel = ModelFactory.createImplementation({
    implementation: SigningKeyModelImpl,
    dependencies: []
});
