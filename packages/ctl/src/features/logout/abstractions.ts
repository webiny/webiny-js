import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CtlError } from "~/domain/errors.js";

export interface LogoutResult {
    loggedOut: true;
    profile: string;
    // `false` when the profile was already logged out, so there was nothing to revoke.
    revoked: boolean;
}

/**
 * `webinyctl logout`: revokes the grant on the server first, then deletes the profile's tokens.
 * When the server can't be reached, the tokens stay, so the person can retry rather than leave a
 * live grant behind. The profile itself stays, for `login --profile`.
 */
export interface ILogoutUseCase {
    execute(profile: string | undefined): Promise<Result<LogoutResult, CtlError<any>>>;
}

export const LogoutUseCase = createAbstraction<ILogoutUseCase>("Ctl/LogoutUseCase");

export namespace LogoutUseCase {
    export type Interface = ILogoutUseCase;
    export type Output = LogoutResult;
}
