import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CtlError } from "~/domain/errors.js";

/**
 * `webinyctl whoami`: asks the API who the token acts as, in which tenant, and until when. It also
 * refreshes what the profile remembers about the login.
 */
export interface IWhoamiUseCase {
    execute(profile: string | undefined): Promise<Result<Record<string, unknown>, CtlError<any>>>;
}

export const WhoamiUseCase = createAbstraction<IWhoamiUseCase>("Ctl/WhoamiUseCase");

export namespace WhoamiUseCase {
    export type Interface = IWhoamiUseCase;
}
