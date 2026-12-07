import { OAuthResource } from "./abstractions.js";

// The API itself: GraphQL and every other endpoint that accepts a Webiny access token.
class ApiOAuthResourceImpl implements OAuthResource.Interface {
    readonly path = "";
}

export const ApiOAuthResource = OAuthResource.createImplementation({
    implementation: ApiOAuthResourceImpl,
    dependencies: []
});
