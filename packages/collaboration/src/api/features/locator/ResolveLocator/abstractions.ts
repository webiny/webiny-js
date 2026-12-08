import type { Result } from "@webiny/feature/api";
import { createAbstraction } from "@webiny/feature/api";
import type { ICollabLocatorResolution } from "~/api/domain/locator/abstractions.js";
import type { ICollabLocatorResolveParams } from "~/api/domain/locator/abstractions.js";
import type { CollabResolverNotFoundError } from "~/api/domain/locator/errors.js";

export interface IResolveLocatorUseCaseErrors {
    resolverNotFound: CollabResolverNotFoundError;
}

type UseCaseError = IResolveLocatorUseCaseErrors[keyof IResolveLocatorUseCaseErrors];

export interface IResolveLocatorUseCase {
    execute(
        params: ICollabLocatorResolveParams
    ): Promise<Result<ICollabLocatorResolution, UseCaseError>>;
}

export const ResolveLocatorUseCase =
    createAbstraction<IResolveLocatorUseCase>("ResolveLocatorUseCase");

export namespace ResolveLocatorUseCase {
    export type Interface = IResolveLocatorUseCase;
    export type Params = ICollabLocatorResolveParams;
    export type Resolution = ICollabLocatorResolution;
    export type Return = Promise<Result<ICollabLocatorResolution, UseCaseError>>;
    export type Error = UseCaseError;
}
