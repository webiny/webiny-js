import { createAbstraction } from "@webiny/feature/admin";

export interface MenuSlugCheck {
    available: boolean;
    takenByTitle: string | null;
}

export interface ICheckMenuSlugGateway {
    execute(slug: string): Promise<MenuSlugCheck>;
}

export const CheckMenuSlugGateway = createAbstraction<ICheckMenuSlugGateway>(
    "NavigationMenus/CheckMenuSlugGateway"
);

export namespace CheckMenuSlugGateway {
    export type Interface = ICheckMenuSlugGateway;
}

export interface ICheckMenuSlugUseCase {
    execute(slug: string): Promise<MenuSlugCheck>;
}

export const CheckMenuSlugUseCase = createAbstraction<ICheckMenuSlugUseCase>(
    "NavigationMenus/CheckMenuSlugUseCase"
);

export namespace CheckMenuSlugUseCase {
    export type Interface = ICheckMenuSlugUseCase;
}
