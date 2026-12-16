import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";

export interface IDescribeNodeTypeRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IDescribeNodeTypeRepositoryErrors[keyof IDescribeNodeTypeRepositoryErrors];

export interface IDescribeNodeTypeRepository {
    execute(
        type: string,
        input?: Record<string, unknown>
    ): Promise<Result<unknown, RepositoryError>>;
}

export const DescribeNodeTypeRepository = createAbstraction<IDescribeNodeTypeRepository>(
    "NavigationMenus/DescribeNodeTypeRepository"
);

export namespace DescribeNodeTypeRepository {
    export type Interface = IDescribeNodeTypeRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<unknown, RepositoryError>>;
}
