import { createAbstraction } from "@webiny/feature/admin";

export interface IDeleteMenuRevisionGateway {
    execute(revisionId: string): Promise<boolean>;
}

export const DeleteMenuRevisionGateway = createAbstraction<IDeleteMenuRevisionGateway>(
    "NavigationMenus/DeleteMenuRevisionGateway"
);

export namespace DeleteMenuRevisionGateway {
    export type Interface = IDeleteMenuRevisionGateway;
}

export interface IDeleteMenuRevisionUseCase {
    execute(revisionId: string): Promise<boolean>;
}

export const DeleteMenuRevisionUseCase = createAbstraction<IDeleteMenuRevisionUseCase>(
    "NavigationMenus/DeleteMenuRevisionUseCase"
);

export namespace DeleteMenuRevisionUseCase {
    export type Interface = IDeleteMenuRevisionUseCase;
}
