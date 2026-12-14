import { createAbstraction } from "@webiny/feature/admin";
import type { BulkActionViewModel } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";

export type { BulkActionViewModel };

export interface IBulkDeleteRedirectsPresenter {
    vm: BulkActionViewModel;
    execute(items: Redirect[]): Promise<void>;
}

export const BulkDeleteRedirectsPresenter = createAbstraction<IBulkDeleteRedirectsPresenter>(
    "WB/BulkDeleteRedirectsPresenter"
);

export namespace BulkDeleteRedirectsPresenter {
    export type Interface = IBulkDeleteRedirectsPresenter;
}

export interface IBulkMoveRedirectsPresenter {
    vm: BulkActionViewModel;
    execute(items: Redirect[], folderId: string): Promise<void>;
}

export const BulkMoveRedirectsPresenter = createAbstraction<IBulkMoveRedirectsPresenter>(
    "WB/BulkMoveRedirectsPresenter"
);

export namespace BulkMoveRedirectsPresenter {
    export type Interface = IBulkMoveRedirectsPresenter;
}
