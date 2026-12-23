import { createAbstraction } from "@webiny/feature/admin";
import type { SelectOptionDto } from "@webiny/admin-ui";
import type { QueryField } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import type { ConditionErrors } from "@webiny/navigation-menus/admin/domain/listQuery/ConditionErrors.js";
import type { ListFormInput } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormInput.js";
import type { ListFormState } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormState.js";
import type { WbPageListSort } from "~/admin/domain/WbPageListStoredSort.js";

export interface WbPageListErrors {
    conditions: ConditionErrors;
    folder: string | null;
    sort: string | null;
    limit: string | null;
    raw: string[];
}

export interface WbPageListFormVm {
    loading: boolean;
    describeError: string | null;
    fields: QueryField[];
    maxLimit: number;
    folderOptions: SelectOptionDto[];
    folderValue: string;
    folderError: string | null;
    sort: WbPageListSort | null;
    errors: WbPageListErrors;
}

export interface IWbPageListFormPresenter {
    readonly form: ListFormState;
    vm: WbPageListFormVm;
    init(input: ListFormInput): void;
    update(input: ListFormInput): void;
    setFolder(folderId: string | null): void;
    selectFolder(value: string): void;
    setSort(sort: string): void;
    dispose(): void;
}

export const WbPageListFormPresenter = createAbstraction<IWbPageListFormPresenter>(
    "NavigationMenusWb/WbPageListFormPresenter"
);

export namespace WbPageListFormPresenter {
    export type Interface = IWbPageListFormPresenter;
    export type ViewModel = WbPageListFormVm;
}
