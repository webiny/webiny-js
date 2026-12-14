import { makeAutoObservable, computed, observableRef, reaction, runInAction } from "mobx";
import type { IReactionDisposer } from "mobx";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions.js";
import type { FolderOption } from "@webiny/navigation-menus/admin/domain/FolderOption.js";
import type { QueryField } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import { parseListQueryDescription } from "@webiny/navigation-menus/admin/domain/listQuery/parseListQueryDescription.js";
import type { ListFormInput } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormInput.js";
import { ListQueryState } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryState.js";
import { followLimitText } from "@webiny/navigation-menus/admin/presentation/ListQuery/followLimitText.js";
import { limitToText } from "@webiny/navigation-menus/admin/presentation/ListQuery/limitToText.js";
import { listConditionErrors } from "@webiny/navigation-menus/admin/presentation/ListQuery/listConditionErrors.js";
import { listLimitError } from "@webiny/navigation-menus/admin/presentation/ListQuery/listLimitError.js";
import { ORDER_UNAVAILABLE_TEXT } from "@webiny/navigation-menus/admin/presentation/ListQuery/listQueryTexts.js";
import { rawWhereErrors } from "@webiny/navigation-menus/admin/presentation/ListQuery/rawWhereErrors.js";
import { withLimitText } from "@webiny/navigation-menus/admin/presentation/ListQuery/withLimitText.js";
import { withWhere } from "@webiny/navigation-menus/admin/presentation/ListQuery/withWhere.js";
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

/** What the form reports while a condition row waits for its value. */
const UNFINISHED_KEYS = ["where"];

const isSort = (value: unknown): value is WbPageListSort => {
    return SORTS.some(sort => sort === value);
};

/** No `sort`, or an empty one, is the server default. */
const storedSort = (data: Record<string, unknown>): WbPageListSort | null => {
    if (data.sort === undefined || (Array.isArray(data.sort) && data.sort.length === 0)) {
        return DEFAULT_SORT;
    }
    const first = Array.isArray(data.sort) ? data.sort[0] : undefined;
    return isSort(first) ? first : null;
};

class WbPageListFormPresenterImpl implements IWbPageListFormPresenter {
    private readonly query = new ListQueryState({
        extractFolder: true,
        matchFixed: "all",
        onRawCommit: () => this.writeQuery()
    });
    private data: Record<string, unknown> = {};
    private errors: Record<string, string> = {};
    private onChange: (data: Record<string, unknown>) => void = noChange;
    private onUnfinished: (keys: string[]) => void = noChange;
    /** The editor's save count last seen: a new one reveals the unfinished rows. */
    private saveAttempt = 0;
    private unfinishedReaction: IReactionDisposer | null = null;
    private loading = false;
    private describeError: string | null = null;
    private fields: QueryField[] = [];
    private maxLimit = 0;
    /** Whether the described order field is sortable; `null` until described. */
    private orderAvailable: boolean | null = null;
    private folders: FolderOption[] = [];
    private foldersLoading = false;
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
            | "onUnfinished"
            | "saveAttempt"
            | "unfinishedReaction"
            | "loading"
            | "describeError"
            | "fields"
            | "maxLimit"
            | "orderAvailable"
            | "folders"
            | "foldersLoading"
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
            onUnfinished: false,
            saveAttempt: false,
            unfinishedReaction: false,
            loading: true,
            describeError: true,
            fields: observableRef,
            maxLimit: true,
            orderAvailable: true,
            folders: observableRef,
            foldersLoading: true,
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
            foldersLoading: this.foldersLoading,
            foldersError: this.foldersError,
            folderId,
            query: this.query,
            sort: storedSort(this.data),
            limitText: this.limitText,
            errors: this.formErrors()
        };
    }

    init(input: ListFormInput): void {
        this.saveAttempt = input.saveAttempt;
        this.initLimit = input.data.limit;
        this.limitText = limitToText(input.data.limit);
        this.follow(input);
        void this.loadFields();
        void this.loadFolders();
        this.unfinishedReaction?.();
        this.unfinishedReaction = reaction(
            () => this.query.unfinished.length > 0,
            unfinished => this.onUnfinished(unfinished ? UNFINISHED_KEYS : [])
        );
    }

    update(input: ListFormInput): void {
        this.limitText = followLimitText(this.limitText, input.data.limit);
        this.follow(input);
        if (input.saveAttempt !== this.saveAttempt) {
            this.saveAttempt = input.saveAttempt;
            this.query.revealEmpty();
        }
    }

    writeQuery(): void {
        const next = withWhere(this.data, this.query.written().where);
        if (next) {
            this.write(next);
        }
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
        const next = withLimitText(this.data, text);
        if (next) {
            this.write(next);
        }
    }

    dispose(): void {
        this.query.dispose();
        this.unfinishedReaction?.();
        this.unfinishedReaction = null;
        this.onUnfinished([]);
        this.describeSequence += 1;
        this.folderSequence += 1;
        this.loading = false;
        this.foldersLoading = false;
    }

    private follow(input: ListFormInput): void {
        this.data = input.data;
        this.errors = input.errors;
        this.onChange = input.onChange;
        this.onUnfinished = input.onUnfinished;
        this.query.sync(input.data.where);
    }

    private write(data: Record<string, unknown>): void {
        this.data = data;
        this.onChange(data);
    }

    /**
     * The prop errors on their fields, with the editor's own wording where it
     * knows the cause: an unavailable row, an order or a limit the description no longer allows.
     */
    private formErrors(): WbPageListErrors {
        const mapped = this.query.errorsFor(this.errors);
        return {
            conditions: listConditionErrors(mapped, this.query.rows, this.fields),
            folder: mapped.extra,
            sort: this.sortError(),
            limit: listLimitError({
                limit: this.data.limit,
                maxLimit: this.maxLimit,
                initLimit: this.initLimit,
                errors: this.errors
            }),
            raw: rawWhereErrors(this.errors)
        };
    }

    private sortError(): string | null {
        const sort = storedSort(this.data);
        if (this.orderAvailable === false || (this.orderAvailable && sort === null)) {
            return ORDER_UNAVAILABLE_TEXT;
        }
        return this.errors["sort.0"] ?? this.errors.sort ?? null;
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
        this.foldersLoading = true;
        const result = await this.listFolderOptions.execute(FOLDER_TYPE);
        if (sequence !== this.folderSequence) {
            return;
        }
        runInAction(() => {
            this.foldersLoading = false;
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
