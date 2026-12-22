import type { IHttpResponse } from "@webiny/api-kernel-core";
import type { ProjectStatus } from "@webiny/wcp";

/**
 * The answer to a request the project's status refuses. The body is a coded error, as
 * `rejectedTokenResponse`'s is, and its `data` is the status, so the Admin can show the WCP message.
 * `CorsHeadersDecorator` adds the CORS headers on the way out.
 */
export function projectStatusResponse(
    statusCode: number,
    code: string,
    message: string,
    status: ProjectStatus
): IHttpResponse {
    return {
        statusCode,
        headers: { "content-type": "application/json" },
        body: { message, code, data: status.toDto() }
    };
}
