import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

export interface ISearchPagesGateway {
    execute(search: string, language: string | null): Promise<WbPageOption[]>;
}

export const SearchPagesGateway = createAbstraction<ISearchPagesGateway>(
    "NavigationMenusWb/SearchPagesGateway"
);

export namespace SearchPagesGateway {
    export type Interface = ISearchPagesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<WbPageOption[]>;
}
