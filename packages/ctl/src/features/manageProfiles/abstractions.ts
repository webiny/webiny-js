import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CtlError } from "~/domain/errors.js";

type Output = Promise<Result<Record<string, unknown>, CtlError<any>>>;

/** `webinyctl profiles list`: every saved profile, and which one is current. */
export interface IListProfilesUseCase {
    execute(): Output;
}

export const ListProfilesUseCase =
    createAbstraction<IListProfilesUseCase>("Ctl/ListProfilesUseCase");

export namespace ListProfilesUseCase {
    export type Interface = IListProfilesUseCase;
}

/** `webinyctl profiles use <name>`: the profile commands use when `--profile` isn't given. */
export interface IUseProfileUseCase {
    execute(name: string): Output;
}

export const UseProfileUseCase = createAbstraction<IUseProfileUseCase>("Ctl/UseProfileUseCase");

export namespace UseProfileUseCase {
    export type Interface = IUseProfileUseCase;
}

/**
 * `webinyctl profiles remove <name>`: logs out (revoking the grant when the server can be reached)
 * and forgets the profile.
 */
export interface IRemoveProfileUseCase {
    execute(name: string): Output;
}

export const RemoveProfileUseCase = createAbstraction<IRemoveProfileUseCase>(
    "Ctl/RemoveProfileUseCase"
);

export namespace RemoveProfileUseCase {
    export type Interface = IRemoveProfileUseCase;
}
