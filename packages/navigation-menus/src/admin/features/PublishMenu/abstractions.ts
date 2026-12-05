import { createAbstraction } from "@webiny/feature/admin";
import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface IPublishMenuGateway {
    execute(revisionId: string, token: MenuEditToken): Promise<MenuWriteResult>;
}

export const PublishMenuGateway = createAbstraction<IPublishMenuGateway>(
    "NavigationMenus/PublishMenuGateway"
);

export namespace PublishMenuGateway {
    export type Interface = IPublishMenuGateway;
}

export interface IPublishMenuUseCase {
    execute(revisionId: string, token: MenuEditToken): Promise<MenuWriteResult>;
}

export const PublishMenuUseCase = createAbstraction<IPublishMenuUseCase>(
    "NavigationMenus/PublishMenuUseCase"
);

export namespace PublishMenuUseCase {
    export type Interface = IPublishMenuUseCase;
}
