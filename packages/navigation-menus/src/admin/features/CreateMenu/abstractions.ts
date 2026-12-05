import { createAbstraction } from "@webiny/feature/admin";

export interface CreateMenuInput {
    title: string;
    slug: string;
    language: string | null;
}

export interface ICreateMenuGateway {
    /** The new menu's id; throws NavigationMenuGatewayError. */
    execute(input: CreateMenuInput): Promise<string>;
}

export const CreateMenuGateway = createAbstraction<ICreateMenuGateway>(
    "NavigationMenus/CreateMenuGateway"
);

export namespace CreateMenuGateway {
    export type Interface = ICreateMenuGateway;
}

export interface ICreateMenuUseCase {
    execute(input: CreateMenuInput): Promise<string>;
}

export const CreateMenuUseCase = createAbstraction<ICreateMenuUseCase>(
    "NavigationMenus/CreateMenuUseCase"
);

export namespace CreateMenuUseCase {
    export type Interface = ICreateMenuUseCase;
}
