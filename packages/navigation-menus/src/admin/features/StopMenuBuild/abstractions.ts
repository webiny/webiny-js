import { createAbstraction } from "@webiny/feature/admin";

export interface IStopMenuBuildGateway {
    execute(menuId: string): Promise<boolean>;
}

export const StopMenuBuildGateway = createAbstraction<IStopMenuBuildGateway>(
    "NavigationMenus/StopMenuBuildGateway"
);

export namespace StopMenuBuildGateway {
    export type Interface = IStopMenuBuildGateway;
}

export interface IStopMenuBuildUseCase {
    execute(menuId: string): Promise<boolean>;
}

export const StopMenuBuildUseCase = createAbstraction<IStopMenuBuildUseCase>(
    "NavigationMenus/StopMenuBuildUseCase"
);

export namespace StopMenuBuildUseCase {
    export type Interface = IStopMenuBuildUseCase;
}
