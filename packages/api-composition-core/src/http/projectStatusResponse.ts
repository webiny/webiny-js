import { codedErrorBody } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import type { ProjectShutDownError } from "@webiny/api-core/features/wcp/ProjectStatusGuard/index.js";
import type { ProjectLoginBlockedError } from "@webiny/api-core/features/wcp/ProjectStatusGuard/index.js";

// The body's `data` is the project status, so the Admin can show the WCP message.
export function projectStatusResponse(
    statusCode: number,
    error: ProjectShutDownError | ProjectLoginBlockedError
): IHttpResponse {
    const body = codedErrorBody(error);

    return {
        statusCode,
        headers: { "content-type": "application/json" },
        body
    };
}
