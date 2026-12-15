import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions/index.js";
import type { FolderOption } from "@webiny/navigation-menus/admin/domain/FolderOption.js";
import type { QueryField } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import type { QueryFieldValueType } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import type { ConditionMatch } from "@webiny/navigation-menus/admin/domain/listQuery/QueryRow.js";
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
import { ListStoredSort } from "~/admin/domain/ListStoredSort.js";
import { StoredModelId } from "~/admin/domain/StoredModelId.js";
import { CmsEntryListFormPresenter as Abstraction } from "./abstractions.js";
import type { CmsEntryListErrors } from "./abstractions.js";
import type { CmsEntryListFormVm } from "./abstractions.js";
import type { CmsEntryListSortDirection } from "./abstractions.js";

const NODE_TYPE = "cmsEntryList";
const MODEL_NOT_FOUND = "NavigationMenusCms/Model/NotFound";
const MODEL_NOT_FOUND_TEXT = "This model can't be used in menus.";
const FOLDER_FIELD = "folderId";
const FOLDER_NOTE = "This folder only. Entries in its subfolders are not included.";

class CmsEntryListFormPresenterImpl implements Abstraction.Interface {
    private static readonly DATE_ORDER_OPTIONS: SelectOptionDto[] = [
        { label: "Newest first", value: "DESC" },
        { label: "Oldest first", value: "ASC" }
    ];
    private static readonly NUMBER_ORDER_OPTIONS: SelectOptionDto[] = [
        { label: "Smallest first", value: "ASC" },
        { label: "Largest first", value: "DESC" }
    ];
    private static readonly TEXT_ORDER_OPTIONS: SelectOptionDto[] = [
        { label: "A to Z", value: "ASC" },
        { label: "Z to A", value: "DESC" }
    ];
    // Boolean fields are not sortable.
    private static readonly ORDER_OPTIONS_BY_TYPE: Partial<
        Record<QueryFieldValueType, SelectOptionDto[]>
    > = {
        date: CmsEntryListFormPresenterImpl.DATE_ORDER_OPTIONS,
        dateOnly: CmsEntryListFormPresenterImpl.DATE_ORDER_OPTIONS,
        number: CmsEntryListFormPresenterImpl.NUMBER_ORDER_OPTIONS,
        text: CmsEntryListFormPresenterImpl.TEXT_ORDER_OPTIONS,
        choice: CmsEntryListFormPresenterImpl.TEXT_ORDER_OPTIONS
    };
    /** A sort field the description does not list. */
    private static readonly ORDER_OPTIONS: SelectOptionDto[] = [
        { label: "Ascending", value: "ASC" },
        { label: "Descending", value: "DESC" }
    ];

    private readonly query = new ListQueryState({
        extractFolder: false,
        matchFixed: null,
        onRawCommit: () => this.writeQuery()
    });
    private data: Record<string, unknown> = {};
    private errors: Record<string, string> = {};
    private onChange: (data: Record<string, unknown>) => void = () => undefined;
    private readonly report = new KeptRowsReport(
        this.query,
        () => !this.loading && !this.foldersLoading
    );
    /** The model the fields and folders are for. */
    private modelId = "";
    private loading = false;
    private describeError: string | null = null;
    private description: ListQueryDescription | null = null;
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
            CmsEntryListFormPresenterImpl,
            | "query"
            | "data"
            | "errors"
            | "onChange"
            | "report"
            | "modelId"
            | "loading"
            | "describeError"
            | "description"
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
            setMatch: false,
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
            modelId: true,
            loading: true,
            describeError: true,
            description: observableRef,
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

    get vm(): CmsEntryListFormVm {
        const fields = this.fields();
        const sort = ListStoredSort.from(this.data);
        const sortFields = fields.filter(field => field.sortable);
        return {
            modelId: this.modelId,
            loading: this.loading,
            describeError: this.describeError,
            fields,
            sortFields,
            maxLimit: this.description ? this.description.maxLimit : 0,
            foldersLoading: this.foldersLoading,
            foldersError: this.foldersError,
            described: fields.length > 0 && !this.foldersLoading,
            query: this.query,
            sortField: sort.field,
            sortDirection: sort.direction,
            sortOptions: CmsEntryListFormPresenterImpl.sortOptions(sortFields, sort.field),
            orderOptions: CmsEntryListFormPresenterImpl.orderOptions(sortFields, sort.field),
            limitText: this.limitText,
            errors: this.formErrors(fields)
        };
    }

    init(input: ListFormInput): void {
        this.initLimit = input.data.limit;
        this.limitText = limitToText(input.data.limit);
        this.follow(input);
        const modelId = StoredModelId.from(input.data).toString();
        this.load(modelId);
        this.report.start(input);
    }

    update(input: ListFormInput): void {
        this.limitText = followLimitText(this.limitText, input.data.limit);
        /*
         * Load first: it forgets the old model's fields before the rows are read. A model change
         * (the lead form's `ListModelChange`) starts the query over.
         */
        const modelId = StoredModelId.from(input.data).toString();
        if (modelId !== this.modelId) {
            this.query.reset();
            this.load(modelId);
        }
        this.follow(input);
        this.report.follow(input);
    }

    setMode(mode: ListQueryMode): void {
        this.query.setMode(mode);
        this.writeQuery();
    }

    setMatch(match: ConditionMatch): void {
        this.query.setMatch(match);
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

    setSortField(fieldId: string): void {
        const { direction } = ListStoredSort.from(this.data);
        this.write({ ...this.data, sort: [`${fieldId}_${direction}`] });
    }

    setSortDirection(direction: CmsEntryListSortDirection): void {
        const { field } = ListStoredSort.from(this.data);
        if (!field) {
            return;
        }
        this.write({ ...this.data, sort: [`${field}_${direction}`] });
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
        if (!this.description) {
            return [];
        }
        return CmsEntryListFormPresenterImpl.formFields(this.description, this.folders);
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
        this.query.clearFields();
        this.loading = modelId !== "";
        this.foldersLoading = modelId !== "";
        if (!modelId) {
            return;
        }
        void this.loadFields(modelId);
        void this.loadFolders(modelId);
    }

    /**
     * The prop errors on their fields, with the editor's own wording where it
     * knows the cause: an unavailable row, an order or a limit the description no longer allows.
     */
    private formErrors(fields: QueryField[]): CmsEntryListErrors {
        const mapped = this.query.errorsFor(this.errors);
        return {
            conditions: listConditionErrors(mapped, this.query.rows, fields),
            sort: this.sortError(fields),
            limit: listLimitError({
                limit: this.data.limit,
                maxLimit: this.description ? this.description.maxLimit : 0,
                initLimit: this.initLimit,
                errors: this.errors
            }),
            raw: rawWhereErrors(this.errors)
        };
    }

    private sortError(fields: QueryField[]): string | null {
        const { field } = ListStoredSort.from(this.data);
        if (this.description) {
            const described = fields.find(item => item.id === field);
            if (!described || !described.sortable) {
                return ORDER_UNAVAILABLE_TEXT;
            }
        }
        return this.errors["sort.0"] ?? this.errors.sort ?? null;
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
                if (result.error.is(MODEL_NOT_FOUND)) {
                    this.describeError = MODEL_NOT_FOUND_TEXT;
                } else {
                    this.describeError = result.error.message;
                }
                return;
            }
            this.description = ListQueryDescription.parse(result.value);
            this.query.setFields(this.fields());
        });
    }

    private async loadFolders(modelId: string): Promise<void> {
        const sequence = this.folderSequence;
        const folderType = CmsEntryListFormPresenterImpl.folderType(modelId);
        const result = await this.listFolderOptions.execute(folderType);
        if (sequence !== this.folderSequence) {
            return;
        }
        runInAction(() => {
            this.foldersLoading = false;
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

    private static sortOptions(
        sortFields: QueryField[],
        sortField: string | null
    ): SelectOptionDto[] {
        const options = sortFields.map(field => ({ label: field.label, value: field.id }));
        return notAvailableOptions(options, sortField ? [sortField] : []);
    }

    private static orderOptions(
        sortFields: QueryField[],
        sortField: string | null
    ): SelectOptionDto[] {
        const field = sortFields.find(item => item.id === sortField);
        if (!field) {
            return CmsEntryListFormPresenterImpl.ORDER_OPTIONS;
        }
        return (
            CmsEntryListFormPresenterImpl.ORDER_OPTIONS_BY_TYPE[field.valueType] ??
            CmsEntryListFormPresenterImpl.ORDER_OPTIONS
        );
    }

    private static folderType(modelId: string): string {
        return `cms:${modelId}`;
    }

    /** The folder field as a choice of the model's folders; every other field with empty operators. */
    private static formFields(
        description: ListQueryDescription,
        folders: FolderOption[]
    ): QueryField[] {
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
    }
}

export const CmsEntryListFormPresenter = Abstraction.createImplementation({
    implementation: CmsEntryListFormPresenterImpl,
    dependencies: [DescribeNodeTypeUseCase, ListFolderOptionsUseCase]
});
