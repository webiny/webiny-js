import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";

/**
 * An app error such as `NavigationMenusCms/Model/NotFound` arrives as a `DomainError` with the
 * API's code: read it with `error.is(code)`.
 */
export interface IDescribeNodeTypeErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDescribeNodeTypeErrors[keyof IDescribeNodeTypeErrors];

export interface IDescribeNodeTypeUseCase {
    execute(type: string, input?: Record<string, unknown>): Promise<Result<unknown, UseCaseError>>;
}

export const DescribeNodeTypeUseCase = createAbstraction<IDescribeNodeTypeUseCase>(
    "NavigationMenus/DescribeNodeTypeUseCase"
);

export namespace DescribeNodeTypeUseCase {
    export type Interface = IDescribeNodeTypeUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<unknown, UseCaseError>>;
}
