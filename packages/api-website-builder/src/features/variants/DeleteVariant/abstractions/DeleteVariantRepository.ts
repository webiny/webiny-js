import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { VariantNotFoundError } from "~/domain/variant/errors.js";
import type { VariantPersistenceError } from "~/domain/variant/errors.js";

export interface IDeleteVariantParams {
    id: string;
}

export interface IDeleteVariantRepository {
    execute(params: IDeleteVariantParams): Promise<Result<boolean, RepositoryError>>;
}

export interface IDeleteVariantRepositoryErrors {
    notFound: VariantNotFoundError;
    persistence: VariantPersistenceError;
}

type RepositoryError = IDeleteVariantRepositoryErrors[keyof IDeleteVariantRepositoryErrors];

export const DeleteVariantRepository = createAbstraction<IDeleteVariantRepository>(
    "Wb/DeleteVariantRepository"
);

export namespace DeleteVariantRepository {
    export type Interface = IDeleteVariantRepository;
    export type Params = IDeleteVariantParams;
    export type Return = Promise<Result<boolean, RepositoryError>>;
    export type Error = RepositoryError;
}
