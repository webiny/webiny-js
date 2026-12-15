import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

export interface ISearchEntriesGateway {
    execute(modelId: string, query: string): Promise<CmsEntryOption[]>;
}

export const SearchEntriesGateway = createAbstraction<ISearchEntriesGateway>(
    "NavigationMenusCms/SearchEntriesGateway"
);

export namespace SearchEntriesGateway {
    export type Interface = ISearchEntriesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsEntryOption[]>;
}
