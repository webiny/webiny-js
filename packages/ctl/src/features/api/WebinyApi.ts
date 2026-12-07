import { Result } from "@webiny/feature/api";
import { executeGraphQL } from "@webiny/sdk/methods/executeGraphQL.js";
import { WebinyApi as Abstraction } from "./abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { CurrentSession } from "~/domain/CurrentSession.js";
import { ApiRequestError } from "~/domain/errors.js";
import { ForbiddenError } from "~/domain/errors.js";
import { NetworkError } from "~/domain/errors.js";
import { TokenRejectedError } from "~/domain/errors.js";

const GET_CURRENT_SESSION = /* GraphQL */ `
    query WebinyCtlGetCurrentSession {
        oauth {
            getCurrentSession {
                data {
                    identity {
                        id
                        displayName
                        email
                    }
                    tenant {
                        id
                        name
                    }
                    client {
                        id
                        name
                    }
                    grant {
                        id
                        createdAt
                        expiresAt
                    }
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

// The API's answer when the request has no identity: the token wasn't accepted.
const NOT_AUTHENTICATED_CODES = [
    "OAuth/Session/NotAuthenticated",
    "Security/Identity/NotAuthenticated"
];

interface SessionResponse {
    data: unknown;
    error: { code: string | null; message: string } | null;
}

class SdkWebinyApi implements Abstraction.Interface {
    constructor(private runtime: CtlRuntime.Interface) {}

    async getCurrentSession(request: Abstraction.Request) {
        const config = {
            endpoint: request.apiUrl.toString(),
            tenant: request.tenant,
            token: request.accessToken
        };
        const result = await executeGraphQL(config, this.runtime.fetch, GET_CURRENT_SESSION);

        if (result.isFail()) {
            const error = result.error;
            if (error.code === "HTTP_ERROR" && error.data.status === 401) {
                return Result.fail(
                    new TokenRejectedError("The API didn't accept the access token.")
                );
            }
            if (error.code === "HTTP_ERROR" && error.data.status === 403) {
                return Result.fail(new ForbiddenError("The API refused the request."));
            }
            if (error.code === "NETWORK_ERROR") {
                return Result.fail(new NetworkError(config.endpoint, error.message));
            }
            return Result.fail(new ApiRequestError(error.message, null));
        }

        const response: SessionResponse | undefined = result.value?.oauth?.getCurrentSession;
        if (!response) {
            return Result.fail(
                new ApiRequestError(
                    "The API has no OAuth session query. Is OAuth turned off in this project?",
                    null
                )
            );
        }
        if (response.error) {
            const code = response.error.code ?? null;
            if (code && NOT_AUTHENTICATED_CODES.includes(code)) {
                return Result.fail(new TokenRejectedError(response.error.message));
            }
            return Result.fail(new ApiRequestError(response.error.message, code));
        }

        const session = CurrentSession.parse(response.data);
        if (!session) {
            return Result.fail(
                new ApiRequestError("The API answered the session query with no session.", null)
            );
        }
        return Result.ok(session);
    }
}

export const WebinyApi = Abstraction.createImplementation({
    implementation: SdkWebinyApi,
    dependencies: [CtlRuntime]
});
