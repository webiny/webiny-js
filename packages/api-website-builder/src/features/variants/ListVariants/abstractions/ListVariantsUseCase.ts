import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WbVariant } from "~/domain/variant/abstractions.js";
import type { VariantNotAuthorizedError } from "~/domain/variant/errors.js";
import type { VariantPersistenceError } from "~/domain/variant/errors.js";
import type { IListVariantsParams } from "./ListVariantsRepository.js";

export interface IListVariantsUseCase {
    execute(params: IListVariantsParams): Promise<Result<WbVariant[], UseCaseError>>;
}

export interface IListVariantsUseCaseErrors {
    notAuthorized: VariantNotAuthorizedError;
    persistence: VariantPersistenceError;
}

type UseCaseError = IListVariantsUseCaseErrors[keyof IListVariantsUseCaseErrors];

/** List variants for an experiment. */
export const ListVariantsUseCase =
    createAbstraction<IListVariantsUseCase>("Wb/ListVariantsUseCase");

export namespace ListVariantsUseCase {
    export type Interface = IListVariantsUseCase;
    export type Params = IListVariantsParams;
    export type Return = Promise<Result<WbVariant[], UseCaseError>>;
    export type Error = UseCaseError;
}
