import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions/index.js";
import type { FolderOption } from "@webiny/navigation-menus/admin/domain/FolderOption.js";
import type { QueryField } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import { ListQueryDescription } from "@webiny/navigation-menus/admin/domain/listQuery/ListQueryDescription.js";
import { KeptRowsReport } from "@webiny/navigation-menus/admin/presentation/ListQuery/KeptRowsReport.js";
import type { ListFormInput } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListFormInput.js";
import type { ListQueryMode } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryMode.js";
import { ListQueryState } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryState.js";
import { followLimitText } from "@webiny/navigation-menus/admin/presentation/ListQuery/followLimitText.js";
import { limitToText } from "@webiny/navigation-menus/admin/presentation/ListQuery/limitToText.js";
import { listConditionErrors } from "@webiny/navigation-menus/admin/presentation/ListQuery/listConditionErrors.js";
import { listLimitError } from "@webiny/navigation-menus/admin/presentation/ListQuery/listLimitError.js";
import { notAvailableOptions } from "@webiny/navigation-menus/admin/presentation/ListQuery/notAvailableOptions.js";
import { ORDER_UNAVAILABLE_TEXT } from "@webiny/navigation-menus/admin/presentation/ListQuery/listQueryTexts.js";
import { rawWhereErrors } from "@webiny/navigation-menus/admin/presentation/ListQuery/rawWhereErrors.js";
import { withLimitText } from "@webiny/navigation-menus/admin/presentation/ListQuery/withLimitText.js";
import { withWhere } from "@webiny/navigation-menus/admin/presentation/ListQuery/withWhere.js";
import { ROOT_FOLDER_ID } from "~/admin/domain/ROOT_FOLDER_ID.js";
import { WbPageListStoredSort } from "~/admin/domain/WbPageListStoredSort.js";
import { WbPageListFormPresenter as Abstraction } from "./abstractions.js";
import type { WbPageListErrors } from "./abstractions.js";
import type { WbPageListFormVm } from "./abstractions.js";

const NODE_TYPE = "wbPageList";
const FOLDER_TYPE = "wb:page";
const FOLDER_FIELD = "folderId";
const ORDER_FIELD = "publishedOn";
/** The "All folders" option; a Select option cannot have an empty value. */
const ALL_FOLDERS = "__all__";

class WbPageListFormPresenterImpl implements Abstraction.Interface {
    private readonly query = new ListQueryState({
        extractFolder: true,
        matchFixed: "all",
        onRawCommit: () => this.writeQuery()
    });
    private data: Record<string, unknown> = {};
    private errors: Record<string, string> = {};
    private onChange: (data: Record<string, unknown>) => void = () => undefined;
    private readonly report = new KeptRowsReport(
        this.query,
        () => !this.loading && !this.foldersLoading
    );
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
            | "report"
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
            /*
             * Not actions: the query's own edit ends first, so its kept rows are reported before
             * the write, as when the view edited the query itself.
             */
            setMode: false,
            addRow: false,
            removeRow: false,
            setRowField: false,
            setRowOperator: false,
            setRowValue: false,
            setRawText: false,
            commitRaw: false,
            query: false,
            data: observableRef,
            errors: observableRef,
            onChange: false,
            report: false,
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
        const errors = this.formErrors();
        return {
            loading: this.loading,
            describeError: this.describeError,
            fields: this.fields,
            maxLimit: this.maxLimit,
            folders: this.folders,
            foldersLoading: this.foldersLoading,
            foldersError: this.foldersError,
            folderId,
            folderOptions: this.folderOptions(folderId),
            folderValue: folderId ?? ALL_FOLDERS,
            folderError: errors.folder ?? this.foldersError,
            query: this.query,
            sort: WbPageListStoredSort.from(this.data).sort,
            limitText: this.limitText,
            errors
        };
    }

    init(input: ListFormInput): void {
        this.initLimit = input.data.limit;
        this.limitText = limitToText(input.data.limit);
        this.follow(input);
        void this.loadFields();
        void this.loadFolders();
        this.report.start(input);
    }

    update(input: ListFormInput): void {
        this.limitText = followLimitText(this.limitText, input.data.limit);
        this.follow(input);
        this.report.follow(input);
    }

    setMode(mode: ListQueryMode): void {
        this.query.setMode(mode);
        this.writeQuery();
    }

    addRow(): void {
        this.query.addRow();
    }

    removeRow(key: string): void {
        this.query.removeRow(key);
        this.writeQuery();
    }

    setRowField(key: string, fieldId: string): void {
        this.query.setField(key, fieldId);
        this.writeQuery();
    }

    setRowOperator(key: string, operator: string): void {
        this.query.setOperator(key, operator);
        this.writeQuery();
    }

    setRowValue(key: string, input: unknown): void {
        this.query.setValue(key, input);
        this.writeQuery();
    }

    setRawText(text: string): void {
        this.query.setRawText(text);
    }

    commitRaw(): void {
        this.query.commitRaw();
        this.writeQuery();
    }

    setFolder(folderId: string | null): void {
        this.query.setExtra(folderId ? { [FOLDER_FIELD]: folderId } : null);
        this.writeQuery();
    }

    selectFolder(value: string): void {
        this.setFolder(value === ALL_FOLDERS ? null : value);
    }

    setSort(sort: string): void {
        if (!WbPageListStoredSort.isSort(sort)) {
            return;
        }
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
        this.report.stop();
        this.describeSequence += 1;
        this.folderSequence += 1;
        this.loading = false;
        this.foldersLoading = false;
    }

    /** Writes the query's `where`; nothing when it is unchanged. */
    private writeQuery(): void {
        const next = withWhere(this.data, this.query.written().where);
        if (next) {
            this.write(next);
        }
    }

    private folderOptions(folderId: string | null): SelectOptionDto[] {
        const options = [
            { label: "All folders", value: ALL_FOLDERS },
            { label: "Home", value: ROOT_FOLDER_ID },
            ...this.folders.map(folder => ({ label: folder.label, value: folder.id }))
        ];
        if (this.foldersLoading) {
            return options;
        }
        return notAvailableOptions(options, folderId ? [folderId] : []);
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
        const sort = WbPageListStoredSort.from(this.data).sort;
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
            const description = ListQueryDescription.parse(result.value);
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
