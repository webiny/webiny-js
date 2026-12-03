import { createFeature } from "@webiny/feature/api";
import { SelfHostedAuthApiFeature } from "./SelfHostedAuthApiFeature.js";
import { readSigningSecret } from "./readSigningSecret.js";

/**
 * The API extension `<SelfHostedAuth />` adds to the project: the JWT identity provider, the login
 * and password use cases and their GraphQL schema. Its own module, so the API bundle imports only
 * the API side, not the project extension.
 *
 * It reads the signing secret from `WEBINY_SELF_HOSTED_AUTH_SECRET` and throws without it. The
 * standalone server builds a scope with every extension before it takes traffic (the schema setup),
 * so a missing secret stops the server at start, not on the first login.
 *
 * The credential storage comes from a storage extension (`<SelfHostedAuthSql />`).
 */
export const SelfHostedAuthExtension = createFeature({
    name: "SelfHostedAuthExtension",
    register(container) {
        const signingSecret = readSigningSecret(process.env);
        SelfHostedAuthApiFeature.register(container, { signingSecret });
    }
});
