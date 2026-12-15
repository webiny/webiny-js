import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";

export interface DescribeNodeTypeInput {
    type: string;
    input?: Record<string, unknown> | null;
}

/** A throw from the node type's `describe` is returned as the error. */
type IDescribeNodeTypeError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | Error;

export interface IDescribeNodeTypeUseCase {
    execute(
        input: DescribeNodeTypeInput
    ): Promise<Result<Record<string, unknown>, IDescribeNodeTypeError>>;
}

export const DescribeNodeTypeUseCase = createAbstraction<IDescribeNodeTypeUseCase>(
    "NavigationMenus/DescribeNodeTypeUseCase"
);

export namespace DescribeNodeTypeUseCase {
    export type Interface = IDescribeNodeTypeUseCase;
    export type Input = DescribeNodeTypeInput;
    export type Output = Record<string, unknown>;
    export type Error = IDescribeNodeTypeError;
}
