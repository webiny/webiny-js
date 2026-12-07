import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions.js";
import type { FolderOption } from "@webiny/navigation-menus/admin/domain/FolderOption.js";
import type { QueryField } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import type { ConditionErrors } from "@webiny/navigation-menus/admin/domain/listQuery/conditionErrors.js";
import { parseListQueryDescription } from "@webiny/navigation-menus/admin/domain/listQuery/parseListQueryDescription.js";
import type { ListFormInput } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormInput.js";
import { ListQueryState } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryState.js";
import { limitErrorText } from "@webiny/navigation-menus/admin/presentation/ListQuery/limitErrorText.js";
import {
    CONDITIONS_UNAVAILABLE_TEXT,
    ORDER_UNAVAILABLE_TEXT
} from "@webiny/navigation-menus/admin/presentation/ListQuery/listQueryTexts.js";
import { parseLimitText } from "@webiny/navigation-menus/admin/presentation/ListQuery/parseLimitText.js";
import { rawWhereErrors } from "@webiny/navigation-menus/admin/presentation/ListQuery/rawWhereErrors.js";
import { unavailableRowText } from "@webiny/navigation-menus/admin/presentation/ListQuery/unavailableRowText.js";
import { WbPageListFormPresenter as Abstraction } from "./abstractions.js";
import type {
    IWbPageListFormPresenter,
    WbPageListErrors,
    WbPageListFormVm,
    WbPageListSort
} from "./abstractions.js";

const NODE_TYPE = "wbPageList";
const FOLDER_TYPE = "wb:page";
const FOLDER_FIELD = "folderId";
const ORDER_FIELD = "publishedOn";
/** The server default when no `sort` is stored. */
const DEFAULT_SORT: WbPageListSort = "publishedOn_DESC";
const SORTS: WbPageListSort[] = ["publishedOn_DESC", "publishedOn_ASC"];

const noChange = (): void => undefined;

const isSort = (value: unknown): value is WbPageListSort => {
    return SORTS.some(sort => sort === value);
};

const storedSort = (data: Record<string, unknown>): WbPageListSort | null => {
    if (data.sort === undefined) {
        return DEFAULT_SORT;
    }
    const first = Array.isArray(data.sort) ? data.sort[0] : undefined;
    return isSort(first) ? first : null;
};

const limitToText = (limit: unknown): string => {
    return typeof limit === "number" ? String(limit) : "";
};

const sameWhere = (a: unknown, b: unknown): boolean => {
    return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
};

class WbPageListFormPresenterImpl implements IWbPageListFormPresenter {
    private readonly query = new ListQueryState({ extractFolder: true, matchFixed: "all" });
    private data: Record<string, unknown> = {};
    private errors: Record<string, string> = {};
    private onChange: (data: Record<string, unknown>) => void = noChange;
    private loading = false;
    private describeError: string | null = null;
    private fields: QueryField[] = [];
    private maxLimit = 0;
    /** Whether the described order field is sortable; `null` until described. */
    private orderAvailable: boolean | null = null;
    private folders: FolderOption[] = [];
    private foldersError: string | null = null;
    private limitText = "";
    /** The `limit` passed to `init`, for the "maximum changed" sentence. */
    private initLimit: unknown = undefined;
    /** Each load and `dispose` takes the next number; an older answer is dropped. */
    private describeSequence = 0;
    private folderSequence = 0;

    constructor(
        private readonly describeNodeType: DescribeNodeTypeUseCase.Interface,
        private readonly listFolderOptions: ListFolderOptionsUseCase.Interface
    ) {
        makeAutoObservable<
            WbPageListFormPresenterImpl,
            | "query"
            | "data"
            | "errors"
            | "onChange"
            | "loading"
            | "describeError"
            | "fields"
            | "maxLimit"
            | "orderAvailable"
            | "folders"
            | "foldersError"
            | "limitText"
            | "initLimit"
            | "describeSequence"
            | "folderSequence"
            | "describeNodeType"
            | "listFolderOptions"
        >(this, {
            vm: computed,
            query: false,
            data: observableRef,
            errors: observableRef,
            onChange: false,
            loading: true,
            describeError: true,
            fields: observableRef,
            maxLimit: true,
            orderAvailable: true,
            folders: observableRef,
            foldersError: true,
            limitText: true,
            initLimit: false,
            describeSequence: false,
            folderSequence: false,
            describeNodeType: false,
            listFolderOptions: false
        });
    }

    get vm(): WbPageListFormVm {
        const stored = this.query.extra ? this.query.extra[FOLDER_FIELD] : undefined;
        const folderId = typeof stored === "string" ? stored : null;
        return {
            loading: this.loading,
            describeError: this.describeError,
            fields: this.fields,
            maxLimit: this.maxLimit,
            folders: this.folders,
            foldersError: this.foldersError,
            folderId,
            query: this.query,
            sort: storedSort(this.data),
            limitText: this.limitText,
            errors: this.formErrors()
        };
    }

    init(input: ListFormInput): void {
        this.initLimit = input.data.limit;
        this.limitText = limitToText(input.data.limit);
        this.follow(input);
        void this.loadFields();
        void this.loadFolders();
    }

    update(input: ListFormInput): void {
        if (parseLimitText(this.limitText) !== input.data.limit) {
            this.limitText = limitToText(input.data.limit);
        }
        this.follow(input);
    }

    writeQuery(): void {
        const where = this.query.written().where;
        if (sameWhere(where, this.data.where)) {
            return;
        }
        const next = { ...this.data };
        if (where === undefined) {
            delete next.where;
        } else {
            next.where = where;
        }
        this.write(next);
    }

    setFolder(folderId: string | null): void {
        this.query.setExtra(folderId ? { [FOLDER_FIELD]: folderId } : null);
        this.writeQuery();
    }

    setSort(sort: WbPageListSort): void {
        this.write({ ...this.data, sort: [sort] });
    }

    setLimit(text: string): void {
        this.limitText = text;
        const limit = parseLimitText(text);
        if (limit === this.data.limit) {
            return;
        }
        const next = { ...this.data };
        if (limit === undefined) {
            delete next.limit;
        } else {
            next.limit = limit;
        }
        this.write(next);
    }

    dispose(): void {
        this.describeSequence += 1;
        this.folderSequence += 1;
        this.loading = false;
    }

    private follow(input: ListFormInput): void {
        this.data = input.data;
        this.errors = input.errors;
        this.onChange = input.onChange;
        this.query.sync(input.data.where);
    }

    private write(data: Record<string, unknown>): void {
        this.data = data;
        this.onChange(data);
    }

    /**
     * The prop errors on their fields, with the editor's own wording (Decision 10) where it
     * knows the cause: an unavailable row, an order or a limit the description no longer allows.
     */
    private formErrors(): WbPageListErrors {
        return {
            conditions: this.conditionErrors(),
            folder: this.query.errorsFor(this.errors).extra,
            sort: this.sortError(),
            limit: this.limitError(),
            raw: rawWhereErrors(this.errors)
        };
    }

    private conditionErrors(): ConditionErrors {
        const result = this.query.errorsFor(this.errors);
        const rows = { ...result.rows };
        for (const row of this.query.rows) {
            if (row.unavailable) {
                rows[row.key] = unavailableRowText(row, this.fields);
            }
        }
        const block = result.block ? CONDITIONS_UNAVAILABLE_TEXT : null;
        return { rows, extra: result.extra, block };
    }

    private sortError(): string | null {
        const sort = storedSort(this.data);
        if (this.orderAvailable === false || (this.orderAvailable && sort === null)) {
            return ORDER_UNAVAILABLE_TEXT;
        }
        return this.errors["sort.0"] ?? this.errors.sort ?? null;
    }

    private limitError(): string | null {
        const limit = this.data.limit;
        if (this.maxLimit > 0 && typeof limit === "number" && limit > this.maxLimit) {
            return limitErrorText(this.maxLimit, limit === this.initLimit);
        }
        return this.errors.limit ?? null;
    }

    private async loadFields(): Promise<void> {
        this.describeSequence += 1;
        const sequence = this.describeSequence;
        this.loading = true;
        const result = await this.describeNodeType.execute(NODE_TYPE);
        if (sequence !== this.describeSequence) {
            return;
        }
        runInAction(() => {
            this.loading = false;
            if (result.isFail()) {
                this.describeError = result.error.message;
                this.fields = [];
                this.maxLimit = 0;
                this.orderAvailable = null;
                return;
            }
            const description = parseListQueryDescription(result.value);
            const order = description.fields.find(field => field.id === ORDER_FIELD);
            const fields = description.fields.filter(
                field => field.id !== FOLDER_FIELD && field.id !== ORDER_FIELD
            );
            this.describeError = null;
            this.fields = fields;
            this.maxLimit = description.maxLimit;
            this.orderAvailable = order?.sortable === true;
            this.query.setFields(fields);
        });
    }

    private async loadFolders(): Promise<void> {
        this.folderSequence += 1;
        const sequence = this.folderSequence;
        const result = await this.listFolderOptions.execute(FOLDER_TYPE);
        if (sequence !== this.folderSequence) {
            return;
        }
        runInAction(() => {
            if (result.isFail()) {
                this.folders = [];
                this.foldersError = result.error.message;
                return;
            }
            this.folders = result.value;
            this.foldersError = null;
        });
    }
}

export const WbPageListFormPresenter = Abstraction.createImplementation({
    implementation: WbPageListFormPresenterImpl,
    dependencies: [DescribeNodeTypeUseCase, ListFolderOptionsUseCase]
});
