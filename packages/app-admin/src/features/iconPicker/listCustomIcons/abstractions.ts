import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface ICustomIcon {
    type: "custom";
    name: string;
    value: string;
}

// Use Case

export interface IListCustomIconsErrors {
    domain: DomainError;
}

type UseCaseError = IListCustomIconsErrors[keyof IListCustomIconsErrors];

export interface IListCustomIconsUseCase {
    execute(): Promise<Result<ICustomIcon[], UseCaseError>>;
}

export const ListCustomIconsUseCase = createAbstraction<IListCustomIconsUseCase>(
    "IconPicker/ListCustomIconsUseCase"
);

export namespace ListCustomIconsUseCase {
    export type Interface = IListCustomIconsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ICustomIcon[], UseCaseError>>;
}

// Gateway

export interface IListCustomIconsGateway {
    execute(): Promise<ICustomIcon[]>;
}

export const ListCustomIconsGateway = createAbstraction<IListCustomIconsGateway>(
    "IconPicker/ListCustomIconsGateway"
);

export namespace ListCustomIconsGateway {
    export type Interface = IListCustomIconsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ICustomIcon[]>;
}
