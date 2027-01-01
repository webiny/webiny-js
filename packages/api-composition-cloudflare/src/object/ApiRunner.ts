import type { Logger } from "@webiny/api-core/features/logger/index.js";
import { corsHeaders } from "@webiny/api-kernel-core";
import { internalServerErrorResponse } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import { CloudflareApi } from "~/api/CloudflareApi.js";
import type { CloudflareApiConfig } from "~/api/types.js";
import { WorkerResponse } from "~/transport/index.js";
import { RequestTimedOutError } from "./RequestTimedOutError.js";
import { RequestTimeLimit } from "./RequestTimeLimit.js";

// An object's API: created when it's first needed, and shared by all of the object's requests.
export class ApiRunner {
    private readonly timeLimit = new RequestTimeLimit();
    private api: CloudflareApi | undefined;

    constructor(
        private readonly config: CloudflareApiConfig,
        private readonly logger: Logger.Interface
    ) {}

    async handle(request: Request): Promise<Response> {
        try {
            const answer = this.getApi().handle(request);
            const response = await this.timeLimit.apply(answer);
            return WorkerResponse.from(response);
        } catch (error) {
            const response = this.toErrorResponse(request, error);
            return WorkerResponse.from(response);
        }
    }

    measureDatabaseDistance(): Promise<number> {
        return this.getApi().storages.measureDistance();
    }

    private getApi(): CloudflareApi {
        this.api ??= CloudflareApi.create(this.config, {
            logger: this.logger,
            schemaManaged: true
        });
        return this.api;
    }

    private toErrorResponse(request: Request, error: unknown): IHttpResponse {
        const { method } = request;
        const path = new URL(request.url).pathname;
        const origin = request.headers.get("origin") ?? undefined;
        const cors = corsHeaders(origin);

        if (error instanceof RequestTimedOutError) {
            const pools = this.api?.storages.getPoolStates();
            this.logger.error({ method, path, pools }, error.message);
            return {
                statusCode: 504,
                headers: { ...cors, "content-type": "application/json" },
                body: { message: error.message }
            };
        }

        this.logger.error({ method, path, error }, "The API couldn't handle the request.");
        const response = internalServerErrorResponse();
        return { ...response, headers: { ...response.headers, ...cors } };
    }
}
