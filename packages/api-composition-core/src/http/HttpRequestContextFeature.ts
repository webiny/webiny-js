import { createFeature } from "@webiny/feature/api";
import { HttpIdentityLoaderDecorator } from "./HttpIdentityLoaderDecorator.js";
import { HttpAssumePermissionsDecorator } from "./HttpAssumePermissionsDecorator.js";
import { HttpProjectShutDownDecorator } from "./HttpProjectShutDownDecorator.js";
import { HttpProjectLoginBlockedDecorator } from "./HttpProjectLoginBlockedDecorator.js";

/**
 * Sets up the previewed permissions and the identity for every HTTP request, on every transport.
 * The tenant step, and the hand-off into the tenant's scope, is `HttpTenantScopeRouter`, which
 * `registerHttpTransport` registers after the transport feature.
 *
 * Register it BEFORE the transport feature (`ApiGatewayFeature`, `FunctionUrlStreamFeature`,
 * `NodeHttpFeature`), which registers `HttpFeature`. A decorator registered earlier sits further
 * inside, so these run inside `CorsHeadersDecorator` and `ErrorResponseDecorator`: their responses and
 * errors get the CORS headers, and a CORS preflight is answered before any of them runs. Registered
 * after it, a rejected token's 401 reaches the browser without CORS headers and reads as a CORS
 * failure.
 *
 * They run in this order: assume-permissions at request level (a raw header value), then the tenant
 * step and the hand-off, then the identity in the tenant's scope. The tenant comes before the
 * identity because API-key authentication looks the key up in the tenant's partition.
 *
 * The WCP project status is checked twice: a shut-down project is refused at request level, before
 * anything else runs, and a project with blocked logins is refused once the identity is known.
 */
export const HttpRequestContextFeature = createFeature({
    name: "HttpRequestContext",
    register(container) {
        // Decorates HttpRouteDispatcher. Registered first, so the identity loader wraps it and the
        // identity is set by the time it runs.
        container.registerDecorator(HttpProjectLoginBlockedDecorator);
        // Decorates HttpRouteDispatcher, which the hand-off resolves from the tenant's scope.
        container.registerDecorator(HttpIdentityLoaderDecorator);
        // Decorates HttpRouter, at request level.
        container.registerDecorator(HttpAssumePermissionsDecorator);
        // Decorates HttpRouter, at request level. Registered last, so it runs first.
        container.registerDecorator(HttpProjectShutDownDecorator);
    }
});
