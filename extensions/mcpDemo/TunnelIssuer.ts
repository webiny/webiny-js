import { createFeature } from "webiny/api";
import { TunnelOAuthIssuer } from "./TunnelOAuthIssuer.js";

/*
 * Mounted by webiny.config.standalone.tsx only: a deployed AWS API has a public CloudFront URL,
 * which must stay the OAuth issuer there.
 */
export default createFeature({
    name: "McpDemo/TunnelIssuer",
    register(container) {
        container.registerDecorator(TunnelOAuthIssuer);
    }
});
