import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

export interface IGetPagesByEntryIdsGateway {
    execute(entryIds: string[], language: string | null): Promise<WbPageOption[]>;
}

export const GetPagesByEntryIdsGateway = createAbstraction<IGetPagesByEntryIdsGateway>(
    "NavigationMenusWb/GetPagesByEntryIdsGateway"
);

export namespace GetPagesByEntryIdsGateway {
    export type Interface = IGetPagesByEntryIdsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<WbPageOption[]>;
}
