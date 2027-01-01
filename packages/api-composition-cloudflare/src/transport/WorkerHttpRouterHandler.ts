import { corsHeaders } from "@webiny/api-kernel-core";
import { HttpRouter } from "@webiny/api-kernel-core";
import { internalServerErrorResponse } from "@webiny/api-kernel-core";
import { RequestBodyLimit } from "@webiny/api-kernel-core";
import { RequestBodyTooLargeError } from "@webiny/api-kernel-core";
import type { IHttpRequest } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import type { InputContext } from "@webiny/api-kernel-core";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { WorkerHttpInputHandler } from "./abstractions.js";
import type { WorkerHttpInput } from "./WorkerHttpInput.js";
import { WorkerRequestBody } from "./WorkerRequestBody.js";

/*
 * An object has 128 MB for everything, and a body is held whole while it's parsed. 10 MB is also
 * what the API accepts on AWS.
 */
const DEFAULT_MAX_BODY_BYTES = 10 * 1024 * 1024;

class WorkerHttpRouterHandlerImpl implements WorkerHttpInputHandler.Interface {
    constructor(
        private readonly router: HttpRouter.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async execute(ctx: InputContext<WorkerHttpInput>): Promise<IHttpResponse> {
        try {
            const request = await this.readRequest(ctx.input);
            return await this.router.route(request);
        } catch (error) {
            // The router answers its own errors, so these are from reading the request.
            const cors = corsHeaders(ctx.input.headers.origin);
            if (error instanceof RequestBodyTooLargeError) {
                return {
                    statusCode: 413,
                    headers: { ...cors, "content-type": "application/json" },
                    body: { message: error.message }
                };
            }
            this.logger.error({ error }, "Reading the request failed.");
            const response = internalServerErrorResponse();
            return { ...response, headers: { ...response.headers, ...cors } };
        }
    }

    private async readRequest({ request, headers }: WorkerHttpInput): Promise<IHttpRequest> {
        const url = new URL(request.url);
        const limit = RequestBodyLimit.fromEnv(process.env, DEFAULT_MAX_BODY_BYTES);
        const body = new WorkerRequestBody(request, limit);

        return {
            method: request.method,
            path: url.pathname,
            headers,
            query: Object.fromEntries(url.searchParams),
            pathParameters: {},
            body: await body.read()
        };
    }
}

export const WorkerHttpRouterHandler = WorkerHttpInputHandler.createImplementation({
    implementation: WorkerHttpRouterHandlerImpl,
    dependencies: [HttpRouter, Logger]
});
