import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { AuthorizationServerMetadata } from "~/domain/AuthorizationServerMetadata.js";
import type { Credentials } from "~/domain/Credentials.js";
import type { CtlError } from "~/domain/errors.js";

interface BrowserLoginOptions {
    // `false` with `--no-browser`: the URL is only printed.
    openBrowser: boolean;
}

/**
 * Authorization code + PKCE through the browser (RFC 8252): Admin signs the person in with the
 * project's IdP, they approve, and the browser brings the code back to a loopback listener.
 */
export interface IBrowserLoginFlow {
    run(
        metadata: AuthorizationServerMetadata,
        options: BrowserLoginOptions
    ): Promise<Result<Credentials, CtlError<any>>>;
}

export const BrowserLoginFlow = createAbstraction<IBrowserLoginFlow>("Ctl/BrowserLoginFlow");

export namespace BrowserLoginFlow {
    export type Interface = IBrowserLoginFlow;
    export type Options = BrowserLoginOptions;
}

/**
 * The device authorization grant (RFC 8628), for a CLI with no browser of its own: the person
 * enters a code on Admin's Device page, wherever they are signed in, while the CLI polls.
 */
export interface IDeviceLoginFlow {
    run(metadata: AuthorizationServerMetadata): Promise<Result<Credentials, CtlError<any>>>;
}

export const DeviceLoginFlow = createAbstraction<IDeviceLoginFlow>("Ctl/DeviceLoginFlow");

export namespace DeviceLoginFlow {
    export type Interface = IDeviceLoginFlow;
}

interface LoginInput {
    // The positional `<api-url>`.
    apiUrl: string | undefined;
    // `--profile`: the name to save the login as, or the saved profile to log in to again.
    profile: string | undefined;
    device: boolean;
    openBrowser: boolean;
}

/** `webinyctl login`: logs in, saves the profile and its tokens, and makes it the current one. */
export interface ILoginUseCase {
    execute(input: LoginInput): Promise<Result<Record<string, unknown>, CtlError<any>>>;
}

export const LoginUseCase = createAbstraction<ILoginUseCase>("Ctl/LoginUseCase");

export namespace LoginUseCase {
    export type Interface = ILoginUseCase;
    export type Input = LoginInput;
}
