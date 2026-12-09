import { Result } from "@webiny/feature/api";
import { ResourceIndicator } from "~/api/domain/ResourceIndicator.js";
import { ConsentingUser } from "~/api/features/consent/abstractions.js";
import { OAuthIssuer } from "~/api/features/issuer/abstractions.js";
import { OAuthResource } from "~/api/features/resources/abstractions.js";
import { ListConnectionEndpointsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListConnectionEndpointsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private issuer: OAuthIssuer.Interface,
        private resources: OAuthResource.Interface[]
    ) {}

    async execute(request: OAuthIssuer.Request) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const issuer = await this.issuer.get(request);
        if (issuer.isFail()) {
            return Result.fail(issuer.error);
        }

        // The API itself isn't one: apps reach it through the endpoints features serve on it.
        const endpoints = this.resources
            .filter(resource => resource.path !== "")
            .map(resource => {
                const url = ResourceIndicator.under(issuer.value, resource.path).toString();
                return { name: resource.name, url };
            });
        return Result.ok(endpoints);
    }
}

export const ListConnectionEndpointsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListConnectionEndpointsUseCaseImpl,
    dependencies: [ConsentingUser, OAuthIssuer, [OAuthResource, { multiple: true }]]
});
