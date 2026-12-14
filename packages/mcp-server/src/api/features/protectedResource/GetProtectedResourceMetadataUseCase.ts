import { Result } from "@webiny/feature/api";
import { OAuthIssuer } from "@webiny/oauth/api/index.js";
import { OAuthScope } from "@webiny/oauth/api/index.js";
import { McpResource } from "~/api/domain/McpResource.js";
import { GetProtectedResourceMetadataUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetProtectedResourceMetadataUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private issuer: OAuthIssuer.Interface) {}

    async execute(params: UseCaseAbstraction.Params) {
        const issuer = await this.issuer.get({ headers: params.headers });
        if (issuer.isFail()) {
            return Result.fail(issuer.error);
        }

        const resource = McpResource.under(issuer.value);
        if (!resource.publishesMetadataAt(params.path)) {
            return Result.ok(null);
        }

        // The API is its own authorization server: its issuer is the API's URL.
        return Result.ok(
            resource.toMetadata({ authorizationServer: issuer.value, scopes: [OAuthScope.WEBINY] })
        );
    }
}

export const GetProtectedResourceMetadataUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetProtectedResourceMetadataUseCaseImpl,
    dependencies: [OAuthIssuer]
});
