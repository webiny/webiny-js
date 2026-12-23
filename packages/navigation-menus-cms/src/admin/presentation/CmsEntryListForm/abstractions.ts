import { createAbstraction } from "@webiny/feature/admin";
import type { SelectOptionDto } from "@webiny/admin-ui";
import type { QueryField } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import type { ConditionErrors } from "@webiny/navigation-menus/admin/domain/listQuery/ConditionErrors.js";
import type { ListFormInput } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormInput.js";
import type { ListFormState } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormState.js";

export type CmsEntryListSortDirection = "ASC" | "DESC";

export interface CmsEntryListErrors {
    conditions: ConditionErrors;
    sort: string | null;
    limit: string | null;
    raw: string[];
}

export interface CmsEntryListFormVm {
    loading: boolean;
    describeError: string | null;
    fields: QueryField[];
    maxLimit: number;
    foldersError: string | null;
    /*
     * Waits for the folders: a stored folder condition would read "not available" until they
     * answer.
     */
    described: boolean;
    sortField: string | null;
    sortDirection: CmsEntryListSortDirection;
    sortOptions: SelectOptionDto[];
    orderOptions: SelectOptionDto[];
    errors: CmsEntryListErrors;
}

export interface ICmsEntryListFormPresenter {
    readonly form: ListFormState;
    vm: CmsEntryListFormVm;
    init(input: ListFormInput): void;
    update(input: ListFormInput): void;
    setSortField(fieldId: string): void;
    setSortDirection(direction: CmsEntryListSortDirection): void;
    dispose(): void;
}

export const CmsEntryListFormPresenter = createAbstraction<ICmsEntryListFormPresenter>(
    "NavigationMenusCms/CmsEntryListFormPresenter"
);

export namespace CmsEntryListFormPresenter {
    export type Interface = ICmsEntryListFormPresenter;
    export type ViewModel = CmsEntryListFormVm;
}
