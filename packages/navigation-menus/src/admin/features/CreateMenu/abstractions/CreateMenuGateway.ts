import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface CreateMenuInput {
    title: string;
    slug: string;
    language: string | null;
}

export interface ICreateMenuGateway {
    execute(input: CreateMenuInput): Promise<string>;
}

export const CreateMenuGateway = createAbstraction<ICreateMenuGateway>(
    "NavigationMenus/CreateMenuGateway"
);

export namespace CreateMenuGateway {
    export type Interface = ICreateMenuGateway;
    export type Params = CreateMenuInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<string>;
}
