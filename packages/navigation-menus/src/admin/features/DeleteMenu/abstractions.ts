import { createAbstraction } from "@webiny/feature/admin";

export interface IDeleteMenuGateway {
    execute(menuId: string): Promise<void>;
}

export const DeleteMenuGateway = createAbstraction<IDeleteMenuGateway>(
    "NavigationMenus/DeleteMenuGateway"
);

export namespace DeleteMenuGateway {
    export type Interface = IDeleteMenuGateway;
}

export interface IDeleteMenuUseCase {
    execute(menuId: string): Promise<void>;
}

export const DeleteMenuUseCase = createAbstraction<IDeleteMenuUseCase>(
    "NavigationMenus/DeleteMenuUseCase"
);

export namespace DeleteMenuUseCase {
    export type Interface = IDeleteMenuUseCase;
}
