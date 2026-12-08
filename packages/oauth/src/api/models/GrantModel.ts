import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";

class GrantModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: GRANT_MODEL_ID,
                    name: "OAuth Grant",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    // The tenants the grant covers. Grants are listed by tenant with `tenants_in`.
                    tenants: fields
                        .text()
                        .label("Tenants")
                        .list()
                        .listMinLength(1, "A grant covers at least one tenant."),
                    clientId: fields.text().label("Client ID").required("Client ID is required."),
                    clientName: fields.text().label("Client name"),
                    // Its own field, so grants can be listed by identity.
                    identityId: fields
                        .text()
                        .label("Identity ID")
                        .required("Identity ID is required."),
                    identity: fields.json().label("Identity"),
                    scope: fields.text().label("Scope"),
                    // The resource the token is for (RFC 8707), its `aud`.
                    resource: fields.text().label("Resource"),
                    // The host the client sent the user back to; empty for a device login.
                    redirectHost: fields.text().label("Redirect host"),
                    status: fields.text().label("Status").required("Status is required."),
                    createdAt: fields.number().label("Created at"),
                    expiresAt: fields.number().label("Expires at"),
                    lastUsedAt: fields.number().label("Last used at"),
                    revokedAt: fields.number().label("Revoked at")
                }))
        ];
    }
}

export const GrantModel = ModelFactory.createImplementation({
    implementation: GrantModelImpl,
    dependencies: []
});
