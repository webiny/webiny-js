import { BaseError } from "@webiny/feature/api";
import { ExitCode } from "./ExitCode.js";

/**
 * Every error the CLI reports. Its `code` and `data` go to stderr as JSON, and its `exitCode`
 * becomes the process's exit code.
 */
export abstract class CtlError<TData = void> extends BaseError<TData> {
    public abstract readonly exitCode: ExitCode;
}

/** The command line doesn't parse: an unknown command or option, or a missing argument. */
export class UsageError extends CtlError {
    override readonly code = "Ctl/Command/InvalidUsage" as const;
    override readonly exitCode = ExitCode.Usage;

    constructor(message: string) {
        super({ message });
    }
}

/** `login` was run with neither an API URL nor a saved profile to log in to again. */
export class ApiUrlMissingError extends CtlError {
    override readonly code = "Ctl/ApiUrl/Missing" as const;
    override readonly exitCode = ExitCode.Usage;

    constructor() {
        super({
            message: [
                "Pass the URL of the Webiny API to log in to: webinyctl login <api-url>.",
                "Copy the command from the Connected apps page in Webiny Admin, or run `webiny info` in the project and use its API URL.",
                "To log in again to a saved profile, run webinyctl login --profile <name>."
            ].join(" ")
        });
    }
}

export class ApiUrlInvalidError extends CtlError<{ apiUrl: string }> {
    override readonly code = "Ctl/ApiUrl/Invalid" as const;
    override readonly exitCode = ExitCode.Usage;

    constructor(apiUrl: string) {
        super({
            message: `"${apiUrl}" isn't a URL. Pass the full URL of the Webiny API, starting with https://.`,
            data: { apiUrl }
        });
    }
}

interface NotWebinyApiData {
    apiUrl: string;
    tried: string[];
    // The API URL the server named as its issuer, when the URL was another one on the same host.
    suggestedApiUrl: string | null;
}

/** The URL answered, but not with Webiny's authorization server metadata. Often the Admin URL. */
export class NotWebinyApiError extends CtlError<NotWebinyApiData> {
    override readonly code = "Ctl/ApiUrl/NotWebinyApi" as const;
    override readonly exitCode = ExitCode.Usage;

    constructor(params: NotWebinyApiData) {
        const message = [
            `${params.apiUrl} isn't a Webiny API that webinyctl can log in to.`,
            "Pass the API URL, not the Admin or website URL: the URL the GraphQL endpoint lives under (<api-url>/graphql)."
        ];
        if (params.suggestedApiUrl) {
            message.push(
                `This server's API URL is ${params.suggestedApiUrl}: run webinyctl login ${params.suggestedApiUrl}.`
            );
        } else {
            message.push(
                "Copy the command from the Connected apps page in Webiny Admin, or run `webiny info` in the project and use its API URL."
            );
        }
        super({ message: message.join(" "), data: params });
    }
}

export class ProfileNotFoundError extends CtlError<{ profile: string; profiles: string[] }> {
    override readonly code = "Ctl/Profile/NotFound" as const;
    override readonly exitCode = ExitCode.Usage;

    constructor(profile: string, profiles: string[]) {
        super({
            message: `There's no profile named "${profile}". Run webinyctl profiles list to see them, or webinyctl login <api-url> to create one.`,
            data: { profile, profiles }
        });
    }
}

export class ProfileNameInvalidError extends CtlError<{ profile: string }> {
    override readonly code = "Ctl/Profile/InvalidName" as const;
    override readonly exitCode = ExitCode.Usage;

    constructor(profile: string) {
        super({
            message: `"${profile}" can't be a profile name: use letters, digits, ".", "_", "@" and "-".`,
            data: { profile }
        });
    }
}

interface LoginRequiredData {
    // The exact command to run, for an agent to pass on to the person.
    loginCommand: string;
    profile: string | null;
}

/** There's no usable login: never logged in, logged out, or the grant ended (expired or revoked). */
export class LoginRequiredError extends CtlError<LoginRequiredData> {
    override readonly code = "Ctl/Session/LoginRequired" as const;
    override readonly exitCode = ExitCode.AuthRequired;

    constructor(params: { reason: string; loginCommand: string; profile: string | null }) {
        super({
            message: `${params.reason} Log in with: ${params.loginCommand}`,
            data: { loginCommand: params.loginCommand, profile: params.profile }
        });
    }
}

/** The person chose Deny on the consent screen. */
export class LoginDeniedError extends CtlError {
    override readonly code = "Ctl/Login/Denied" as const;
    override readonly exitCode = ExitCode.AuthRequired;

    constructor() {
        super({ message: "The login was denied in Webiny Admin." });
    }
}

/** Nobody approved the login in time: the device code or the browser wait ran out. */
export class LoginExpiredError extends CtlError {
    override readonly code = "Ctl/Login/Expired" as const;
    override readonly exitCode = ExitCode.AuthRequired;

    constructor(message: string) {
        super({ message });
    }
}

/** The token works, but its user isn't allowed to do this. */
export class ForbiddenError extends CtlError {
    override readonly code = "Ctl/Api/Forbidden" as const;
    override readonly exitCode = ExitCode.Forbidden;

    constructor(message: string) {
        super({ message });
    }
}

export class NetworkError extends CtlError<{ url: string }> {
    override readonly code = "Ctl/Network/Unreachable" as const;
    override readonly exitCode = ExitCode.Network;

    constructor(url: string, reason: string) {
        super({ message: `Couldn't reach ${url}: ${reason}`, data: { url } });
    }
}

interface OAuthServerErrorData {
    // The RFC 6749 error code, e.g. `invalid_grant`.
    error: string;
    status: number | null;
}

/** The authorization server refused a request, or answered with something that isn't OAuth. */
export class OAuthServerError extends CtlError<OAuthServerErrorData> {
    override readonly code = "Ctl/OAuth/RequestFailed" as const;
    override readonly exitCode = ExitCode.Error;

    private constructor(error: string, message: string, status: number | null) {
        super({ message, data: { error, status } });
    }

    /** From an RFC 6749 §5.2 error response, or from a response that isn't one. */
    static fromResponse(status: number, body: unknown): OAuthServerError {
        if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
            let description = body.error;
            if ("error_description" in body && typeof body.error_description === "string") {
                description = body.error_description;
            }
            return new OAuthServerError(body.error, description, status);
        }
        return new OAuthServerError(
            "invalid_response",
            `The authorization server answered with HTTP ${status} and no OAuth response.`,
            status
        );
    }

    static invalidResponse(message: string): OAuthServerError {
        return new OAuthServerError("invalid_response", message, null);
    }

    isInvalidGrant(): boolean {
        return this.data.error === "invalid_grant";
    }
}

/** The Webiny API answered a request with an error. */
export class ApiRequestError extends CtlError<{ apiCode: string | null }> {
    override readonly code = "Ctl/Api/RequestFailed" as const;
    override readonly exitCode = ExitCode.Error;

    constructor(message: string, apiCode: string | null) {
        super({ message, data: { apiCode } });
    }
}

export class CredentialStoreError extends CtlError<{ store: string }> {
    override readonly code = "Ctl/Credentials/StoreFailed" as const;
    override readonly exitCode = ExitCode.Error;

    constructor(store: string, reason: string) {
        super({
            message: `Couldn't use the ${store} credential store: ${reason}`,
            data: { store }
        });
    }
}

/** Another webinyctl process held the profile's lock for too long. */
export class ProfileLockedError extends CtlError<{ profile: string }> {
    override readonly code = "Ctl/Profile/Locked" as const;
    override readonly exitCode = ExitCode.Error;

    constructor(profile: string) {
        super({
            message: `Another webinyctl process is refreshing the login of profile "${profile}". Try again.`,
            data: { profile }
        });
    }
}

/** Reading or writing webinyctl's own files failed. */
export class ConfigFileError extends CtlError<{ path: string }> {
    override readonly code = "Ctl/Config/FileFailed" as const;
    override readonly exitCode = ExitCode.Error;

    constructor(path: string, reason: string) {
        super({ message: `Couldn't use ${path}: ${reason}`, data: { path } });
    }
}

/** The API didn't accept the access token. The caller turns it into a `LoginRequiredError`. */
export class TokenRejectedError extends CtlError {
    override readonly code = "Ctl/Session/TokenRejected" as const;
    override readonly exitCode = ExitCode.AuthRequired;

    constructor(message: string) {
        super({ message });
    }
}

/** Something went wrong that webinyctl didn't expect: a bug, or the machine refused. */
export class UnexpectedError extends CtlError {
    override readonly code = "Ctl/Command/Failed" as const;
    override readonly exitCode = ExitCode.Error;

    constructor(message: string) {
        super({ message });
    }
}
