import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CtlError } from "~/domain/errors.js";

/**
 * `webinyctl status`: what this machine knows about the login, without asking the server. Not being
 * logged in is a status, not an error, so the answer says which command to run instead.
 */
export interface IStatusUseCase {
    execute(profile: string | undefined): Promise<Result<Record<string, unknown>, CtlError<any>>>;
}

export const StatusUseCase = createAbstraction<IStatusUseCase>("Ctl/StatusUseCase");

export namespace StatusUseCase {
    export type Interface = IStatusUseCase;
}
