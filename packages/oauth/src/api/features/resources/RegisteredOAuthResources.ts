import { Result } from "@webiny/feature/api";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { ResourceIndicator } from "~/api/domain/ResourceIndicator.js";
import { OAuthResource } from "./abstractions.js";
import { OAuthResources } from "./abstractions.js";

class RegisteredOAuthResourcesImpl implements OAuthResources.Interface {
    constructor(private resources: OAuthResource.Interface[]) {}

    audienceFor(requested: string | undefined, apiUrl: string) {
        if (requested === undefined) {
            return Result.ok(null);
        }

        const indicator = ResourceIndicator.parse(requested);
        if (indicator.isFail()) {
            return Result.fail(indicator.error);
        }

        /*
         * The API itself isn't stored as a URL: its tokens are for whatever URL the API is reached
         * at when they're signed, which may change during a grant's life.
         */
        if (ResourceIndicator.under(apiUrl, "").is(indicator.value)) {
            return Result.ok(null);
        }

        // The registered spelling, not the client's, so every token for a resource has one `aud`.
        for (const resource of this.resources) {
            const registered = ResourceIndicator.under(apiUrl, resource.path);
            if (registered.is(indicator.value)) {
                return Result.ok(registered.toString());
            }
        }
        return Result.fail(
            OAuthProtocolError.invalidTarget(
                `This server doesn't issue tokens for the resource "${requested}".`
            )
        );
    }
}

export const RegisteredOAuthResources = OAuthResources.createImplementation({
    implementation: RegisteredOAuthResourcesImpl,
    dependencies: [[OAuthResource, { multiple: true }]]
});
