import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";

export interface IGetLatestSingletonEntryGateway {
    // `null` when the API answers with no entry and no error.
    execute(model: CmsModel): Promise<CmsContentEntry | null>;
}

export const GetLatestSingletonEntryGateway = createAbstraction<IGetLatestSingletonEntryGateway>(
    "GetLatestSingletonEntryGateway"
);

export namespace GetLatestSingletonEntryGateway {
    export type Interface = IGetLatestSingletonEntryGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry | null>;
}
