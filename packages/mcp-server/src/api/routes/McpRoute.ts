import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { BearerToken } from "~/api/domain/BearerToken.js";
import { McpHttpRequest } from "~/api/domain/McpHttpRequest.js";
import { McpUnauthorizedError } from "~/api/domain/errors.js";
import { ServeMcpRequestUseCase } from "~/api/features/endpoint/abstractions.js";
import { MCP_RESOURCE_PATH } from "~/api/domain/constants.js";

/** `POST /mcp`: one JSON-RPC message (or batch) from an MCP client, answered with JSON. */
class McpRouteImpl implements HttpRouteHandler.Interface {
    constructor(private serveMcpRequest: ServeMcpRequestUseCase.Interface) {}

    async handle(request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
        const result = await this.serveMcpRequest.execute({
            token: BearerToken.fromHeaders(request.headers),
            request: McpHttpRequest.from(request),
            headers: request.headers
        });

        response.header("cache-control", "no-store");

        if (result.isFail()) {
            const error = result.error;
            if (error instanceof McpUnauthorizedError) {
                return response
                    .status(401)
                    .header("www-authenticate", error.challenge.toHeader())
                    .json(error.challenge.toBody());
            }
            return response
                .status(500)
                .json({ error: "server_error", error_description: error.message });
        }

        const answer = result.value;
        answer.headers.forEach((value, name) => {
            response.header(name, value);
        });
        return response.status(answer.status).end(await answer.text());
    }
}

export const McpRoute = HttpRouteHandler.createImplementation({
    implementation: McpRouteImpl,
    dependencies: [ServeMcpRequestUseCase]
});

class McpRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "mcp";
    readonly method = "POST";
    readonly path = MCP_RESOURCE_PATH;
    readonly handler = McpRoute;
}

export const McpRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: McpRouteDefinitionImpl,
    dependencies: []
});
