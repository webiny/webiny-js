import { createAbstraction } from "@webiny/feature/admin";
import type { QueryField } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import type { ConditionErrors } from "@webiny/navigation-menus/admin/domain/listQuery/conditionErrors.js";
import type { ListFormInput } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormInput.js";
import type { ListQueryState } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryState.js";

export type CmsEntryListSortDirection = "ASC" | "DESC";

export interface CmsEntryListErrors {
    conditions: ConditionErrors;
    sort: string | null;
    limit: string | null;
    /** "<path>: <message>" lines for the raw editor. */
    raw: string[];
}

export interface CmsEntryListFormVm {
    /** The stored model id; empty when none is picked. */
    modelId: string;
    /** The describe answer is pending. */
    loading: boolean;
    /** The failed describe's text; the `modelId` save error is the lead form's. */
    describeError: string | null;
    /**
     * The described fields: the folder field as a choice of folders with its note, every other
     * field with `emptyOperators`.
     */
    fields: QueryField[];
    /** The described fields with `sortable`. */
    sortFields: QueryField[];
    /** 0 until described. */
    maxLimit: number;
    /**
     * The folder answer is pending; the form waits for it, so a stored folder is not marked "not
     * available" meanwhile.
     */
    foldersLoading: boolean;
    /** The failed folder read's message; the folder field then has no options. */
    foldersError: string | null;
    query: ListQueryState;
    /** The stored sort field; `null` when the stored sort cannot be read. */
    sortField: string | null;
    sortDirection: CmsEntryListSortDirection;
    limitText: string;
    errors: CmsEntryListErrors;
}

export interface ICmsEntryListFormPresenter {
    vm: CmsEntryListFormVm;
    /** Reads the stored data and loads the model's fields and folders; called on mount. */
    init(input: ListFormInput): void;
    /** Follows new props: data (`query.sync(data.where)`), errors and `onChange`. */
    update(input: ListFormInput): void;
    /** Writes the query's `where` after an edit of `vm.query`; nothing when it is unchanged. */
    writeQuery(): void;
    /**
     * Writes `ListModelChange.next()`, resets the rows and describes the new model. A `modelId`
     * that arrives through `update` (the lead form) resets the rows and describes it the same way.
     */
    setModel(modelId: string): void;
    setSortField(fieldId: string): void;
    setSortDirection(direction: CmsEntryListSortDirection): void;
    /** An empty, non-integer or below-one text removes `limit`. */
    setLimit(text: string): void;
    dispose(): void;
}

export const CmsEntryListFormPresenter = createAbstraction<ICmsEntryListFormPresenter>(
    "NavigationMenusCms/CmsEntryListFormPresenter"
);

export namespace CmsEntryListFormPresenter {
    export type Interface = ICmsEntryListFormPresenter;
    export type ViewModel = CmsEntryListFormVm;
}
