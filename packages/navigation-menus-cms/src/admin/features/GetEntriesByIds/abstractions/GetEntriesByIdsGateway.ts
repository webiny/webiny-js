import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

export interface IGetEntriesByIdsGateway {
    execute(modelId: string, entryIds: string[]): Promise<CmsEntryOption[]>;
}

export const GetEntriesByIdsGateway = createAbstraction<IGetEntriesByIdsGateway>(
    "NavigationMenusCms/GetEntriesByIdsGateway"
);

export namespace GetEntriesByIdsGateway {
    export type Interface = IGetEntriesByIdsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsEntryOption[]>;
}
