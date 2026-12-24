import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface MenuSlugCheck {
    available: boolean;
    takenByTitle: string | null;
}

export interface ICheckMenuSlugGateway {
    execute(slug: string, groupId?: string): Promise<MenuSlugCheck>;
}

export const CheckMenuSlugGateway = createAbstraction<ICheckMenuSlugGateway>(
    "NavigationMenus/CheckMenuSlugGateway"
);

export namespace CheckMenuSlugGateway {
    export type Interface = ICheckMenuSlugGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuSlugCheck>;
}
