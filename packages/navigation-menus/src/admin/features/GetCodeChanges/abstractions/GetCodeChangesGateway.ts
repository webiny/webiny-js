import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";

export interface IGetCodeChangesGateway {
    execute(): Promise<CodeChanges>;
}

export const GetCodeChangesGateway = createAbstraction<IGetCodeChangesGateway>(
    "NavigationMenus/GetCodeChangesGateway"
);

export namespace GetCodeChangesGateway {
    export type Interface = IGetCodeChangesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CodeChanges>;
}
