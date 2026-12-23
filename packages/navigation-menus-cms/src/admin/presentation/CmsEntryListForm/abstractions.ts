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
    /**
     * The query fields can show: described models always list the folder and the system dates.
     * The folders come first: a stored folder condition would read "not available" until they
     * answer.
     */
    described: boolean;
    /** The stored sort field; `null` when the stored sort cannot be read. */
    sortField: string | null;
    sortDirection: CmsEntryListSortDirection;
    /** The sortable fields, then a stored sort field they cannot show. */
    sortOptions: SelectOptionDto[];
    /** The order words of the sort field's type; "Ascending" / "Descending" for an unlisted field. */
    orderOptions: SelectOptionDto[];
    errors: CmsEntryListErrors;
}

export interface ICmsEntryListFormPresenter {
    // The data, `where` rows and limit, with their commands.
    readonly form: ListFormState;
    vm: CmsEntryListFormVm;
    /** Reads the stored data and loads the model's fields and folders; called on mount. */
    init(input: ListFormInput): void;
    /**
     * Follows new props: data (`form.query.sync(data.where)`), errors and `onChange`. A new `modelId`
     * (the lead form's `ListModelChange`) resets the rows and describes that model.
     */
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
