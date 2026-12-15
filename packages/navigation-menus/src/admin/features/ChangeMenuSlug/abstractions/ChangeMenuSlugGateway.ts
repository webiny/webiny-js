import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

export interface IChangeMenuSlugGateway {
    execute(groupId: string, slug: string): Promise<MenuGroupData>;
}

export const ChangeMenuSlugGateway = createAbstraction<IChangeMenuSlugGateway>(
    "NavigationMenus/ChangeMenuSlugGateway"
);

export namespace ChangeMenuSlugGateway {
    export type Interface = IChangeMenuSlugGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuGroupData>;
}
