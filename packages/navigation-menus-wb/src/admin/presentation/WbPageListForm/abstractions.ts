import { createAbstraction } from "@webiny/feature/admin";
import type { SelectOptionDto } from "@webiny/admin-ui";
import type { FolderOption } from "@webiny/navigation-menus/admin/domain/FolderOption.js";
import type { QueryField } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import type { ConditionErrors } from "@webiny/navigation-menus/admin/domain/listQuery/ConditionErrors.js";
import type { ListFormInput } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormInput.js";
import type { ListQueryMode } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryMode.js";
import type { ListQueryState } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryState.js";
import type { WbPageListSort } from "~/admin/domain/WbPageListStoredSort.js";

export interface WbPageListErrors {
    conditions: ConditionErrors;
    folder: string | null;
    sort: string | null;
    limit: string | null;
    /** "<path>: <message>" lines for the raw editor. */
    raw: string[];
}

export interface WbPageListFormVm {
    /** The describe answer is pending. */
    loading: boolean;
    describeError: string | null;
    /** The described fields without `folderId` and `publishedOn`. */
    fields: QueryField[];
    /** 0 until described. */
    maxLimit: number;
    folders: FolderOption[];
    /** The folder answer is pending; a stored folder is not marked "not available" meanwhile. */
    foldersLoading: boolean;
    /** The failed folder read's message; the options are then empty. */
    foldersError: string | null;
    /** The stored folder (`extra`), `null` for all folders. */
    folderId: string | null;
    /** "All folders" and "Home", the folders, then a stored folder they cannot show (once loaded). */
    folderOptions: SelectOptionDto[];
    /** The folder select's value: the stored folder, or the "All folders" option. */
    folderValue: string;
    /** The folder's save error, else the failed folder read's message. */
    folderError: string | null;
    /** Read-only for the view: edits go through the presenter's commands. */
    query: ListQueryState;
    /** The stored order (no or an empty `sort` is the default); `null` for any other value. */
    sort: WbPageListSort | null;
    limitText: string;
    errors: WbPageListErrors;
}

export interface IWbPageListFormPresenter {
    vm: WbPageListFormVm;
    /** Reads the stored data and loads the fields and folders; called on mount. */
    init(input: ListFormInput): void;
    /** Follows new props: data (`query.sync(data.where)`), errors and `onChange`. */
    update(input: ListFormInput): void;
    /**
     * The query edits below write the query's `where` when it changed, except `addRow` (an empty
     * row writes nothing) and `setRawText` (the text is written on its own once typing pauses).
     */
    setMode(mode: ListQueryMode): void;
    addRow(): void;
    removeRow(key: string): void;
    setRowField(key: string, fieldId: string): void;
    setRowOperator(key: string, operator: string): void;
    setRowValue(key: string, input: unknown): void;
    setRawText(text: string): void;
    /** Applies the raw text on blur; invalid text keeps the stored `where`. */
    commitRaw(): void;
    setFolder(folderId: string | null): void;
    /** Takes a `folderOptions` value: the "All folders" option is no folder. */
    selectFolder(value: string): void;
    /** A value that is not one of the page list orders is ignored. */
    setSort(sort: string): void;
    /** An empty or non-integer text removes `limit`. */
    setLimit(text: string): void;
    dispose(): void;
}

export const WbPageListFormPresenter = createAbstraction<IWbPageListFormPresenter>(
    "NavigationMenusWb/WbPageListFormPresenter"
);

export namespace WbPageListFormPresenter {
    export type Interface = IWbPageListFormPresenter;
    export type ViewModel = WbPageListFormVm;
}
