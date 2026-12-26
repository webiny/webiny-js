import { Result } from "@webiny/feature/api";
import { OAuthIssuer } from "@webiny/oauth/api/index.js";
import { McpResource } from "~/api/domain/McpResource.js";
import { McpResourceLocator } from "./abstractions.js";

class IssuerMcpResourceLocatorImpl implements McpResourceLocator.Interface {
    constructor(private issuer: OAuthIssuer.Interface) {}

    async locate(request: McpResourceLocator.Request) {
        const issuer = await this.issuer.get({ headers: request.headers });
        if (issuer.isFail()) {
            return Result.fail(issuer.error);
        }
        return Result.ok(McpResource.under(issuer.value));
    }
}

export const IssuerMcpResourceLocator = McpResourceLocator.createImplementation({
    implementation: IssuerMcpResourceLocatorImpl,
    dependencies: [OAuthIssuer]
});
