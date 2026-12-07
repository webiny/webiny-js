import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions.js";
import type { FolderOption } from "@webiny/navigation-menus/admin/domain/FolderOption.js";
import type { QueryField } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import type { ConditionErrors } from "@webiny/navigation-menus/admin/domain/listQuery/conditionErrors.js";
import type { ListQueryDescription } from "@webiny/navigation-menus/admin/domain/listQuery/parseListQueryDescription.js";
import { parseListQueryDescription } from "@webiny/navigation-menus/admin/domain/listQuery/parseListQueryDescription.js";
import type { ListFormInput } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormInput.js";
import { ListQueryState } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryState.js";
import { limitErrorText } from "@webiny/navigation-menus/admin/presentation/ListQuery/limitErrorText.js";
import { limitToText } from "@webiny/navigation-menus/admin/presentation/ListQuery/limitToText.js";
import {
    CONDITIONS_UNAVAILABLE_TEXT,
    ORDER_UNAVAILABLE_TEXT
} from "@webiny/navigation-menus/admin/presentation/ListQuery/listQueryTexts.js";
import { parseLimitText } from "@webiny/navigation-menus/admin/presentation/ListQuery/parseLimitText.js";
import { rawWhereErrors } from "@webiny/navigation-menus/admin/presentation/ListQuery/rawWhereErrors.js";
import { sameWhere } from "@webiny/navigation-menus/admin/presentation/ListQuery/sameWhere.js";
import { unavailableRowText } from "@webiny/navigation-menus/admin/presentation/ListQuery/unavailableRowText.js";
import { CmsEntryListFormPresenter as Abstraction } from "./abstractions.js";
import type {
    CmsEntryListErrors,
    CmsEntryListFormVm,
    CmsEntryListSortDirection,
    ICmsEntryListFormPresenter
} from "./abstractions.js";

const NODE_TYPE = "cmsEntryList";
const MODEL_NOT_FOUND = "NavigationMenusCms/Model/NotFound";
const MODEL_NOT_FOUND_TEXT = "This model can't be used in menus.";
const FOLDER_FIELD = "folderId";
const FOLDER_NOTE = "This folder only. Entries in its subfolders are not included.";
/** The server default when no `sort` is stored, and the sort a model change writes. */
const DEFAULT_SORT_FIELD = "firstPublishedOn";
const DEFAULT_SORT_DIRECTION: CmsEntryListSortDirection = "DESC";
const SORT_TEXT = /^(.+)_(ASC|DESC)$/;

interface StoredSort {
    field: string | null;
    direction: CmsEntryListSortDirection;
}

const noChange = (): void => undefined;

const folderType = (modelId: string): string => `cms:${modelId}`;

const storedModelId = (data: Record<string, unknown>): string => {
    return typeof data.modelId === "string" ? data.modelId : "";
};

const storedSort = (data: Record<string, unknown>): StoredSort => {
    if (data.sort === undefined) {
        return { field: DEFAULT_SORT_FIELD, direction: DEFAULT_SORT_DIRECTION };
    }
    const first = Array.isArray(data.sort) ? data.sort[0] : undefined;
    const match = typeof first === "string" ? SORT_TEXT.exec(first) : null;
    if (!match) {
        return { field: null, direction: DEFAULT_SORT_DIRECTION };
    }
    return { field: match[1], direction: match[2] === "ASC" ? "ASC" : "DESC" };
};

/** The folder field as a choice of the model's folders; every other field with empty operators. */
const formFields = (description: ListQueryDescription, folders: FolderOption[]): QueryField[] => {
    return description.fields.map((field): QueryField => {
        if (field.id !== FOLDER_FIELD) {
            return { ...field, emptyOperators: true };
        }
        return {
            ...field,
            valueType: "choice",
            options: folders.map(folder => ({ label: folder.label, value: folder.id })),
            note: FOLDER_NOTE
        };
    });
};

class CmsEntryListFormPresenterImpl implements ICmsEntryListFormPresenter {
    private readonly query = new ListQueryState({ extractFolder: false, matchFixed: null });
    private data: Record<string, unknown> = {};
    private errors: Record<string, string> = {};
    private onChange: (data: Record<string, unknown>) => void = noChange;
    /** The model the fields and folders are for. */
    private modelId = "";
    private loading = false;
    private describeError: string | null = null;
    private description: ListQueryDescription | null = null;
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
            CmsEntryListFormPresenterImpl,
            | "query"
            | "data"
            | "errors"
            | "onChange"
            | "modelId"
            | "loading"
            | "describeError"
            | "description"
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
            modelId: true,
            loading: true,
            describeError: true,
            description: observableRef,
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

    get vm(): CmsEntryListFormVm {
        const fields = this.fields();
        const sort = storedSort(this.data);
        return {
            modelId: this.modelId,
            loading: this.loading,
            modelError: this.errors.modelId ?? this.describeError,
            fields,
            sortFields: fields.filter(field => field.sortable),
            maxLimit: this.description ? this.description.maxLimit : 0,
            foldersError: this.foldersError,
            query: this.query,
            sortField: sort.field,
            sortDirection: sort.direction,
            limitText: this.limitText,
            errors: this.formErrors(fields)
        };
    }

    init(input: ListFormInput): void {
        this.initLimit = input.data.limit;
        this.limitText = limitToText(input.data.limit);
        this.follow(input);
        this.load(storedModelId(input.data));
    }

    update(input: ListFormInput): void {
        if (parseLimitText(this.limitText) !== input.data.limit) {
            this.limitText = limitToText(input.data.limit);
        }
        this.follow(input);
        const modelId = storedModelId(input.data);
        if (modelId !== this.modelId) {
            this.load(modelId);
        }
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

    setModel(modelId: string): void {
        if (modelId === storedModelId(this.data)) {
            return;
        }
        this.query.reset();
        this.load(modelId);
        const next: Record<string, unknown> = {
            ...this.data,
            modelId,
            sort: [`${DEFAULT_SORT_FIELD}_${DEFAULT_SORT_DIRECTION}`]
        };
        delete next.where;
        this.write(next);
    }

    setSortField(fieldId: string): void {
        const { direction } = storedSort(this.data);
        this.write({ ...this.data, sort: [`${fieldId}_${direction}`] });
    }

    setSortDirection(direction: CmsEntryListSortDirection): void {
        const { field } = storedSort(this.data);
        if (!field) {
            return;
        }
        this.write({ ...this.data, sort: [`${field}_${direction}`] });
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

    private fields(): QueryField[] {
        return this.description ? formFields(this.description, this.folders) : [];
    }

    /** Forgets the previous model's fields and folders and loads the given model's. */
    private load(modelId: string): void {
        this.modelId = modelId;
        this.describeError = null;
        this.description = null;
        this.folders = [];
        this.foldersError = null;
        this.describeSequence += 1;
        this.folderSequence += 1;
        this.loading = modelId !== "";
        if (!modelId) {
            return;
        }
        void this.loadFields(modelId);
        void this.loadFolders(modelId);
    }

    /**
     * The prop errors on their fields, with the editor's own wording (Decision 10) where it
     * knows the cause: an unavailable row, an order or a limit the description no longer allows.
     */
    private formErrors(fields: QueryField[]): CmsEntryListErrors {
        return {
            conditions: this.conditionErrors(fields),
            sort: this.sortError(fields),
            limit: this.limitError(),
            raw: rawWhereErrors(this.errors)
        };
    }

    private conditionErrors(fields: QueryField[]): ConditionErrors {
        const result = this.query.errorsFor(this.errors);
        const rows = { ...result.rows };
        for (const row of this.query.rows) {
            if (row.unavailable) {
                rows[row.key] = unavailableRowText(row, fields);
            }
        }
        const block = result.block ? CONDITIONS_UNAVAILABLE_TEXT : null;
        return { rows, extra: result.extra, block };
    }

    private sortError(fields: QueryField[]): string | null {
        const { field } = storedSort(this.data);
        if (this.description) {
            const described = fields.find(item => item.id === field);
            if (!described || !described.sortable) {
                return ORDER_UNAVAILABLE_TEXT;
            }
        }
        return this.errors["sort.0"] ?? this.errors.sort ?? null;
    }

    private limitError(): string | null {
        const limit = this.data.limit;
        const maxLimit = this.description ? this.description.maxLimit : 0;
        if (maxLimit > 0 && typeof limit === "number" && limit > maxLimit) {
            return limitErrorText(maxLimit, limit === this.initLimit);
        }
        return this.errors.limit ?? null;
    }

    private async loadFields(modelId: string): Promise<void> {
        const sequence = this.describeSequence;
        const result = await this.describeNodeType.execute(NODE_TYPE, { modelId });
        if (sequence !== this.describeSequence) {
            return;
        }
        runInAction(() => {
            this.loading = false;
            if (result.isFail()) {
                this.describeError = result.error.is(MODEL_NOT_FOUND)
                    ? MODEL_NOT_FOUND_TEXT
                    : result.error.message;
                return;
            }
            this.description = parseListQueryDescription(result.value);
            this.query.setFields(this.fields());
        });
    }

    private async loadFolders(modelId: string): Promise<void> {
        const sequence = this.folderSequence;
        const result = await this.listFolderOptions.execute(folderType(modelId));
        if (sequence !== this.folderSequence) {
            return;
        }
        runInAction(() => {
            if (result.isFail()) {
                this.foldersError = result.error.message;
                return;
            }
            this.folders = result.value;
            if (this.description) {
                this.query.setFields(this.fields());
            }
        });
    }
}

export const CmsEntryListFormPresenter = Abstraction.createImplementation({
    implementation: CmsEntryListFormPresenterImpl,
    dependencies: [DescribeNodeTypeUseCase, ListFolderOptionsUseCase]
});
