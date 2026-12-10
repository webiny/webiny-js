import { ApiStreamClient } from "@webiny/app/features/apiStreamClient";
import { readServerSentEvents } from "@webiny/app/features/apiStreamClient";
import { ApiStreamRequestError } from "@webiny/app/features/apiStreamClient";
import { EnvConfig } from "@webiny/app/features/envConfig";
import { GatewayError } from "@webiny/app/errors/index.js";
import { AdminAssistantGateway as Abstraction } from "./abstractions.js";
import type { AdminAssistantRequest } from "./abstractions.js";
import type { AdminAssistantStreamEvent } from "./abstractions.js";
import { AuthenticationContext } from "~/features/security/AuthenticationContext/index.js";
import { TenantContext } from "~/features/tenancy/abstractions.js";

/*
 * The `/stream/` prefix is required, not cosmetic: it is the CloudFront behavior that targets the
 * Lambda Function URL. Any other path lands on API Gateway and gets buffered.
 */
const STREAM_PATH = "/stream/ai/admin-assistant";

const toBody = (request: AdminAssistantRequest): Record<string, unknown> => {
    const body: Record<string, unknown> = {};

    if (request.chatId) {
        body["chatId"] = request.chatId;
    }
    if (request.prompt) {
        body["prompt"] = request.prompt;
    }
    if (request.approvals?.length) {
        body["approvals"] = request.approvals;
    }
    if (request.pageContext) {
        body["pageContext"] = request.pageContext;
    }
    if (request.clientTools?.length) {
        body["clientTools"] = request.clientTools;
    }
    if (request.toolResults?.length) {
        body["toolResults"] = request.toolResults;
    }
    if (request.controls) {
        body["controls"] = request.controls;
    }

    return body;
};

/**
 * Talks to the API app's chat routes.
 *
 * Streaming goes through `ApiStreamClient`, so auth and tenant headers come from the platform's own
 * decorators — including `x-webiny-authorization`, which the streaming path needs because on AWS
 * SigV4 occupies `Authorization`. Getting that wrong would silently make every streamed request
 * anonymous.
 *
 * The buffered call still uses `fetch`: `ApiStreamClient` hands back an unread `Response` for a caller
 * that owns a read loop, which is the wrong shape for a single JSON answer.
 */
class AdminAssistantGatewayImpl implements Abstraction.Interface {
    constructor(
        private authContext: AuthenticationContext.Interface,
        private envConfig: EnvConfig.Interface,
        private tenantContext: TenantContext.Interface,
        private streamClient: ApiStreamClient.Interface
    ) {}

    async *stream(
        request: AdminAssistantRequest,
        signal?: AbortSignal
    ): AsyncIterable<AdminAssistantStreamEvent> {
        try {
            const response = await this.streamClient.execute({
                path: STREAM_PATH,
                body: toBody(request),
                signal
            });

            yield* readServerSentEvents<AdminAssistantStreamEvent>(response);
        } catch (error) {
            throw toGatewayError(error);
        }
    }
}

function toGatewayError(error: unknown): GatewayError {
    if (error instanceof ApiStreamRequestError) {
        return new GatewayError({
            code: error.code,
            message: error.message,
            data: { statusCode: error.statusCode },
            stack: error.stack
        });
    }

    return GatewayError.from(error);
}

export const AdminAssistantGateway = Abstraction.createImplementation({
    implementation: AdminAssistantGatewayImpl,
    dependencies: [AuthenticationContext, EnvConfig, TenantContext, ApiStreamClient]
});
