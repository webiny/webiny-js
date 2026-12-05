import { createAbstraction } from "@webiny/feature/admin";

export interface IRebuildMenuGateway {
    execute(menuId: string): Promise<boolean>;
}

export const RebuildMenuGateway = createAbstraction<IRebuildMenuGateway>(
    "NavigationMenus/RebuildMenuGateway"
);

export namespace RebuildMenuGateway {
    export type Interface = IRebuildMenuGateway;
}

export interface IRebuildMenuUseCase {
    execute(menuId: string): Promise<boolean>;
}

export const RebuildMenuUseCase = createAbstraction<IRebuildMenuUseCase>(
    "NavigationMenus/RebuildMenuUseCase"
);

export namespace RebuildMenuUseCase {
    export type Interface = IRebuildMenuUseCase;
}
