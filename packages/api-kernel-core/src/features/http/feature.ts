import { createFeature } from "@webiny/feature/api";
import { HttpRouteDispatcherImpl } from "~/features/http/HttpRouter.js";
import { HttpRouterImpl } from "~/features/http/HttpRouter.js";
import { ErrorResponseDecorator } from "~/features/http/decorators/ErrorResponseDecorator.js";
import { CorsHeadersDecorator } from "~/features/http/decorators/CorsHeadersDecorator.js";
import { CompressionDecorator } from "~/features/http/decorators/CompressionDecorator.js";

export const HttpFeature = createFeature({
    name: "Http",
    register(container) {
        // Transient so per-request routes (e.g. GraphQLRoute) resolve from child container
        container.register(HttpRouterImpl);
        /*
         * The same route matcher, for a composition that replaces HttpRouter's implementation to run
         * routes in another container (a tenant's scope): it resolves HttpRouteDispatcher there.
         */
        container.register(HttpRouteDispatcherImpl);
        /*
         * Decorators registered earlier sit further inside. An error thrown by a route, or by a
         * decorator registered before this feature, becomes a response here, and that response then
         * gets the CORS headers from CorsHeadersDecorator.
         */
        container.registerDecorator(ErrorResponseDecorator);
        container.registerDecorator(CorsHeadersDecorator);
        // Registered last so it's the OUTERMOST decorator: it compresses the fully-formed response
        // (after CORS/other headers are set). Emits a gzip/br Buffer body — both terminal transports
        // already handle Buffers (API Gateway base64 + isBase64Encoded; Node server raw bytes).
        container.registerDecorator(CompressionDecorator);
    }
});
