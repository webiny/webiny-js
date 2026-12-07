import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ApiUrl } from "~/domain/ApiUrl.js";
import type { CurrentSession } from "~/domain/CurrentSession.js";
import type { ApiRequestError } from "~/domain/errors.js";
import type { ForbiddenError } from "~/domain/errors.js";
import type { NetworkError } from "~/domain/errors.js";
import type { TokenRejectedError } from "~/domain/errors.js";

type ApiError = ApiRequestError | ForbiddenError | NetworkError | TokenRejectedError;

interface SessionRequest {
    apiUrl: ApiUrl;
    tenant: string;
    accessToken: string;
}

/** The Webiny API, through `@webiny/sdk`, with a Webiny-issued access token. */
export interface IWebinyApi {
    getCurrentSession(request: SessionRequest): Promise<Result<CurrentSession, ApiError>>;
}

export const WebinyApi = createAbstraction<IWebinyApi>("Ctl/WebinyApi");

export namespace WebinyApi {
    export type Interface = IWebinyApi;
    export type Error = ApiError;
    export type Request = SessionRequest;
}
