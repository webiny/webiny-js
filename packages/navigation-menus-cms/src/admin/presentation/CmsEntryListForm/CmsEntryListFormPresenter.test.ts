import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { reaction } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions/index.js";
import type { FolderOption } from "@webiny/navigation-menus/admin/domain/FolderOption.js";
import type { KeptFormState } from "@webiny/navigation-menus/admin/config/KeptFormState.js";
import { ListModelChange } from "~/admin/domain/ListModelChange.js";
import { CmsEntryListFormPresenterFeature } from "./feature.js";
import type { CmsEntryListFormPresenter } from "./abstractions.js";

type DescribeResult = Result<unknown, DomainError>;
type FoldersResult = Result<FolderOption[], DomainError>;
type DescribeAnswer = (type: string, input: Record<string, unknown>) => Promise<DescribeResult>;
type FoldersAnswer = (type: string) => Promise<FoldersResult>;

interface IDeferred<T> {
    promise: Promise<T>;
    resolve: (value: T) => void;
}

interface ISetupOptions {
    describe?: DescribeAnswer;
    folders?: FoldersAnswer;
}

interface ISetup {
    presenter: CmsEntryListFormPresenter.Interface;
    describe: Mock<DescribeAnswer>;
    folders: Mock<FoldersAnswer>;
}

interface IFieldOptionFixture {
    label: string;
    value: string;
}

interface IFieldFixture {
    id: string;
    label: string;
    valueType: string;
    operators: string[];
    sortable: boolean;
    options?: IFieldOptionFixture[];
}

interface IDescriptionFixture {
    fields: IFieldFixture[];
    maxLimit: number;
}

interface IFormHarness {
    data: Record<string, unknown>;
    onChange: Mock<(data: Record<string, unknown>) => void>;
    /** Picks a model as the lead form does: writes `ListModelChange.next()` as the next props. */
    pickModel: (modelId: string) => void;
    onKeep: Mock<(state: KeptFormState | null) => void>;
    saveAttempt: number;
    /** A save of the editor: the same props with the next save attempt. */
    save: () => void;
}

const NOT_FOUND = "NavigationMenusCms/Model/NotFound";
const FOLDER_NOTE = "This folder only. Entries in its subfolders are not included.";

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

/** As `CmsEntryListNodeType.describe()` answers (`CmsListFields`). */
const description = (
    patch: Partial<Record<string, Partial<IFieldFixture>>> = {},
    maxLimit = 100
): IDescriptionFixture => {
    const fields: IFieldFixture[] = [
        {
            id: "title",
            label: "Title",
            valueType: "text",
            operators: ["eq", "not", "in", "not_in", "contains", "not_contains"],
            sortable: true
        },
        {
            id: "body",
            label: "Body",
            valueType: "text",
            operators: ["contains", "not_contains"],
            sortable: false
        },
        {
            id: "price",
            label: "Price",
            valueType: "number",
            operators: ["eq", "not", "lt", "gt", "between"],
            sortable: true
        },
        {
            id: "category",
            label: "Category",
            valueType: "choice",
            operators: ["eq", "not", "in", "not_in"],
            sortable: true,
            options: [{ label: "News", value: "news" }]
        },
        { id: "folderId", label: "Folder", valueType: "text", operators: ["eq"], sortable: false },
        { id: "createdOn", label: "Created on", valueType: "date", operators: [], sortable: true },
        {
            id: "firstPublishedOn",
            label: "First published on",
            valueType: "date",
            operators: [],
            sortable: true
        }
    ];
    return { fields: fields.map(field => ({ ...field, ...patch[field.id] })), maxLimit };
};

const FOLDERS: FolderOption[] = [
    { id: "company", label: "Company" },
    { id: "products", label: "Products" }
];

const setup = (options: ISetupOptions = {}): ISetup => {
    const describe = vi.fn<DescribeAnswer>(
        options.describe ?? (async () => Result.ok(description()))
    );
    const folders = vi.fn<FoldersAnswer>(options.folders ?? (async () => Result.ok(FOLDERS)));
    const container = new Container();
    container.registerInstance(DescribeNodeTypeUseCase, {
        execute: describe
    } as unknown as DescribeNodeTypeUseCase.Interface);
    container.registerInstance(ListFolderOptionsUseCase, {
        execute: folders
    } as unknown as ListFolderOptionsUseCase.Interface);
    CmsEntryListFormPresenterFeature.register(container);
    const { presenter } = CmsEntryListFormPresenterFeature.resolve(container);
    return { presenter, describe, folders };
};

/** Lets pending promise callbacks run. */
const flush = async (): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve, 0));
};

/** Inits the presenter with data and feeds every `onChange` back as the next props (adopted). */
const open = (
    presenter: CmsEntryListFormPresenter.Interface,
    data: Record<string, unknown>,
    errors: Record<string, string> = {},
    kept: unknown = null,
    showUnfinished = false
): IFormHarness => {
    const follow = (): void => {
        presenter.update({
            data: harness.data,
            errors,
            onChange,
            onKeep: harness.onKeep,
            kept,
            showUnfinished,
            saveAttempt: harness.saveAttempt
        });
    };
    const onChange = (next: Record<string, unknown>): void => {
        harness.data = next;
        harness.onChange(next);
        follow();
    };
    const pickModel = (modelId: string): void => {
        const change = ListModelChange.from(harness.data, modelId);
        const next = change.next();
        if (next !== harness.data) {
            onChange(next);
        }
    };
    const harness: IFormHarness = {
        data,
        onChange: vi.fn<(data: Record<string, unknown>) => void>(),
        pickModel,
        onKeep: vi.fn<(state: KeptFormState | null) => void>(),
        saveAttempt: 0,
        save: () => {
            harness.saveAttempt += 1;
            follow();
        }
    };
    presenter.init({
        data,
        errors,
        onChange,
        onKeep: harness.onKeep,
        kept,
        showUnfinished,
        saveAttempt: harness.saveAttempt
    });
    return harness;
};

const STORED = { modelId: "article", sort: ["firstPublishedOn_DESC"], limit: 10 };

const onKeep = (): void => undefined;

describe("CmsEntryListFormPresenter", () => {
    describe("fields", () => {
        it("are the model's described fields: folders on the folder field, empty operators on the others", async () => {
            const { presenter, describe, folders } = setup();
            open(presenter, STORED);
            expect(presenter.vm.loading).toBe(true);
            await flush();

            expect(describe).toHaveBeenCalledTimes(1);
            expect(describe).toHaveBeenCalledWith("cmsEntryList", { modelId: "article" });
            expect(folders).toHaveBeenCalledWith("cms:article");
            expect(presenter.vm.loading).toBe(false);
            expect(presenter.vm.modelId).toBe("article");
            expect(presenter.vm.maxLimit).toBe(100);
            const folder = presenter.vm.fields.find(field => field.id === "folderId");
            expect(folder).toEqual({
                id: "folderId",
                label: "Folder",
                valueType: "choice",
                operators: ["eq"],
                sortable: false,
                options: [
                    { label: "Company", value: "company" },
                    { label: "Products", value: "products" }
                ],
                note: FOLDER_NOTE
            });
            const others = presenter.vm.fields.filter(field => field.id !== "folderId");
            expect(others.length).toBe(6);
            expect(others.every(field => field.emptyOperators === true)).toBe(true);
            expect(presenter.vm.sortFields.map(field => field.id)).toEqual([
                "title",
                "price",
                "category",
                "createdOn",
                "firstPublishedOn"
            ]);
        });

        it("describes nothing without a model", async () => {
            const { presenter, describe, folders } = setup();
            open(presenter, { sort: ["firstPublishedOn_DESC"], limit: 10 });
            await flush();

            expect(describe).not.toHaveBeenCalled();
            expect(folders).not.toHaveBeenCalled();
            expect(presenter.vm.loading).toBe(false);
            expect(presenter.vm.modelId).toBe("");
            expect(presenter.vm.fields).toEqual([]);
        });

        it("shows the not-found model's text and marks no row", async () => {
            const { presenter } = setup({
                describe: async () =>
                    Result.fail(new DomainError({ message: "Not found.", code: NOT_FOUND }))
            });
            open(presenter, { ...STORED, where: { body_startsWith: "x" } });
            await flush();

            expect(presenter.vm.describeError).toBe("This model can't be used in menus.");
            expect(presenter.vm.fields).toEqual([]);
            expect(presenter.form.query.rows[0].unavailable).toBeNull();
            expect(presenter.vm.errors.conditions.rows).toEqual({});
        });

        it("shows any other failed describe's message", async () => {
            const { presenter } = setup({
                describe: async () => Result.fail(new DomainError({ message: "No access." }))
            });
            open(presenter, STORED);
            await flush();

            expect(presenter.vm.loading).toBe(false);
            expect(presenter.vm.describeError).toBe("No access.");
        });

        it("keeps the modelId save error out of the describe error (the lead form shows it)", async () => {
            const { presenter } = setup({
                describe: async () => Result.fail(new DomainError({ message: "No access." }))
            });
            open(presenter, STORED, { modelId: "Pick a model." });
            await flush();

            expect(presenter.vm.describeError).toBe("No access.");
        });

        it("marks a disallowed row only after the describe answer", async () => {
            const answer = deferred<DescribeResult>();
            const { presenter } = setup({ describe: () => answer.promise });
            open(presenter, { ...STORED, where: { body_startsWith: "x" } });
            expect(presenter.form.query.rows[0].unavailable).toBeNull();
            expect(presenter.vm.errors.conditions.rows).toEqual({});

            answer.resolve(Result.ok(description()));
            await flush();

            const row = presenter.form.query.rows[0];
            expect(row.unavailable).toBe("operator");
            expect(presenter.vm.errors.conditions.rows[row.key]).toBe(
                'The condition "Body starts with" is no longer allowed.'
            );
        });

        it("marks a removed field only after the describe, also when the folders answer first", async () => {
            const answer = deferred<DescribeResult>();
            const { presenter } = setup({ describe: () => answer.promise });
            open(presenter, { ...STORED, where: { title_contains: "a", subtitle: "x" } });
            await flush();

            expect(presenter.form.query.rows.every(row => row.unavailable === null)).toBe(true);

            answer.resolve(Result.ok(description()));
            await flush();

            const [title, subtitle] = presenter.form.query.rows;
            expect(title.unavailable).toBeNull();
            expect(subtitle.unavailable).toBe("field");
            expect(presenter.vm.errors.conditions.rows[subtitle.key]).toBe(
                'The condition "subtitle is" is no longer allowed.'
            );
        });

        it("gives the folder field its options when the folders answer after the describe", async () => {
            const folderAnswer = deferred<FoldersResult>();
            const { presenter } = setup({ folders: () => folderAnswer.promise });
            open(presenter, { ...STORED, where: { folderId: "company" } });
            await flush();

            const before = presenter.vm.fields.find(field => field.id === "folderId");
            expect(before?.options).toEqual([]);

            folderAnswer.resolve(Result.ok(FOLDERS));
            await flush();

            const after = presenter.vm.fields.find(field => field.id === "folderId");
            expect(after?.options?.map(option => option.value)).toEqual(["company", "products"]);
            expect(presenter.form.query.rows[0].unavailable).toBeNull();
        });

        it("marks the folders loading until their answer or a failure, and for each model", async () => {
            const answers = [deferred<FoldersResult>(), deferred<FoldersResult>()];
            let call = 0;
            const { presenter } = setup({ folders: () => answers[call++].promise });
            const form = open(presenter, STORED);
            expect(presenter.vm.foldersLoading).toBe(true);

            answers[0].resolve(Result.ok(FOLDERS));
            await flush();
            expect(presenter.vm.foldersLoading).toBe(false);

            form.pickModel("product");
            expect(presenter.vm.foldersLoading).toBe(true);
            answers[1].resolve(Result.fail(new DomainError({ message: "No folders." })));
            await flush();
            expect(presenter.vm.foldersLoading).toBe(false);
        });

        it("is not loading folders without a model or after dispose", () => {
            const { presenter } = setup({ folders: () => deferred<FoldersResult>().promise });
            const form = open(presenter, {});
            expect(presenter.vm.foldersLoading).toBe(false);

            form.pickModel("article");
            expect(presenter.vm.foldersLoading).toBe(true);
            presenter.dispose();
            expect(presenter.vm.foldersLoading).toBe(false);
        });

        it("shows a failed folder read's text with no folder options", async () => {
            const { presenter } = setup({
                folders: async () => Result.fail(new DomainError({ message: "No folders." }))
            });
            open(presenter, { ...STORED, where: { folderId: "company" } });
            await flush();

            expect(presenter.vm.foldersError).toBe("No folders.");
            const folder = presenter.vm.fields.find(field => field.id === "folderId");
            expect(folder?.options).toEqual([]);
            expect(presenter.form.query.rows[0].unavailable).toBeNull();
        });

        it("drops a describe or folder answer that returns after dispose", async () => {
            const fieldsAnswer = deferred<DescribeResult>();
            const foldersAnswer = deferred<FoldersResult>();
            const { presenter } = setup({
                describe: () => fieldsAnswer.promise,
                folders: () => foldersAnswer.promise
            });
            open(presenter, STORED);
            presenter.dispose();

            fieldsAnswer.resolve(Result.ok(description()));
            foldersAnswer.resolve(Result.ok(FOLDERS));
            await flush();

            expect(presenter.vm.fields).toEqual([]);
            expect(presenter.vm.loading).toBe(false);
        });
    });

    describe("model", () => {
        it("a lead form change resets where, sort and the rows, keeps the limit, and describes the new model once", async () => {
            const { presenter, describe, folders } = setup();
            const form = open(presenter, {
                ...STORED,
                where: { title_contains: "a" },
                sort: ["price_ASC"],
                limit: 5
            });
            await flush();
            expect(presenter.form.query.rows.length).toBe(1);

            form.pickModel("product");
            await flush();

            expect(form.data).toEqual({
                modelId: "product",
                sort: ["firstPublishedOn_DESC"],
                limit: 5
            });
            expect(presenter.form.query.rows).toEqual([]);
            expect(presenter.vm.sortField).toBe("firstPublishedOn");
            expect(presenter.vm.sortDirection).toBe("DESC");
            expect(describe.mock.calls).toEqual([
                ["cmsEntryList", { modelId: "article" }],
                ["cmsEntryList", { modelId: "product" }]
            ]);
            expect(folders.mock.calls).toEqual([["cms:article"], ["cms:product"]]);
        });

        it("drops the old model's describe and folder answers after a change", async () => {
            const answers: Record<string, IDeferred<DescribeResult>> = {
                article: deferred<DescribeResult>(),
                product: deferred<DescribeResult>()
            };
            const folderAnswers: Record<string, IDeferred<FoldersResult>> = {
                "cms:article": deferred<FoldersResult>(),
                "cms:product": deferred<FoldersResult>()
            };
            const { presenter } = setup({
                describe: (_, input) => answers[String(input.modelId)].promise,
                folders: type => folderAnswers[type].promise
            });
            const form = open(presenter, STORED);
            form.pickModel("product");

            answers.product.resolve(Result.ok(description({}, 50)));
            folderAnswers["cms:product"].resolve(Result.ok([{ id: "shop", label: "Shop" }]));
            await flush();
            answers.article.resolve(Result.ok(description({}, 100)));
            folderAnswers["cms:article"].resolve(Result.ok(FOLDERS));
            await flush();

            expect(presenter.vm.maxLimit).toBe(50);
            const folder = presenter.vm.fields.find(field => field.id === "folderId");
            expect(folder?.options).toEqual([{ label: "Shop", value: "shop" }]);
        });

        it("describes again when the model changes from outside", async () => {
            const { presenter, describe } = setup();
            const onChange = vi.fn();
            presenter.init({
                data: STORED,
                errors: {},
                onChange,
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });
            await flush();

            presenter.update({
                data: { ...STORED, modelId: "product" },
                errors: {},
                onChange,
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });
            await flush();

            expect(describe).toHaveBeenLastCalledWith("cmsEntryList", { modelId: "product" });
            expect(presenter.vm.modelId).toBe("product");
        });
    });

    describe("lead form model change", () => {
        it("follows the lead form's next data: no rows, Conditions mode, the new model described", async () => {
            const { presenter, describe } = setup();
            const onChange = vi.fn();
            const data = { ...STORED, where: { title_contains: "a" }, sort: ["price_ASC"] };
            presenter.init({
                data,
                errors: {},
                onChange,
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });
            await flush();
            presenter.form.query.setMode("raw");
            expect(presenter.form.query.rows.length).toBe(1);

            const next = ListModelChange.from(data, "product").next();
            presenter.update({
                data: next,
                errors: {},
                onChange,
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });
            await flush();

            expect(presenter.vm.modelId).toBe("product");
            expect(presenter.form.query.rows).toEqual([]);
            expect(presenter.form.query.mode).toBe("conditions");
            expect(presenter.vm.sortField).toBe("firstPublishedOn");
            expect(describe).toHaveBeenLastCalledWith("cmsEntryList", { modelId: "product" });
            expect(onChange).not.toHaveBeenCalled();
        });
    });

    describe("outside model change", () => {
        it("never marks the new model's rows with the old model's fields", async () => {
            const { presenter } = setup({
                describe: async (_, input) => {
                    if (input.modelId === "article") {
                        return Result.ok(description());
                    }
                    return Result.fail(new DomainError({ message: "No access." }));
                }
            });
            const onChange = vi.fn();
            const data = { ...STORED, where: { body_startsWith: "x" } };
            presenter.init({
                data,
                errors: {},
                onChange,
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });
            await flush();
            expect(presenter.form.query.rows[0].unavailable).toBe("operator");

            presenter.update({
                data: { ...data, modelId: "product" },
                errors: {},
                onChange,
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });
            await flush();

            expect(presenter.vm.describeError).toBe("No access.");
            expect(presenter.form.query.rows[0].unavailable).toBeNull();
            expect(presenter.vm.errors.conditions.rows).toEqual({});
        });
    });

    describe("conditions", () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it("writes is empty and is not empty as null on a described field", async () => {
            const { presenter } = setup();
            const form = open(presenter, STORED);
            await flush();
            const query = presenter.form.query;

            query.addRow();
            const [row] = query.rows;
            presenter.form.setRowOperator(row.key, "empty");
            expect(form.data.where).toEqual({ title: null });

            presenter.form.setRowOperator(row.key, "not_empty");
            expect(form.data.where).toEqual({ title_not: null });
        });

        it("never offers is empty on the Folder row", async () => {
            const { presenter } = setup();
            open(presenter, { ...STORED, where: { folderId: null } });
            await flush();

            expect(presenter.form.query.rows[0].unavailable).toBe("operator");
        });

        it("writes a folder condition", async () => {
            const { presenter } = setup();
            const form = open(presenter, STORED);
            await flush();
            const query = presenter.form.query;

            query.addRow();
            const [row] = query.rows;
            presenter.form.setRowField(row.key, "folderId");
            presenter.form.setRowValue(row.key, "company");

            expect(form.data.where).toEqual({ folderId: "company" });
        });

        it("writes any with one row as OR", async () => {
            const { presenter } = setup();
            const form = open(presenter, { ...STORED, where: { title_contains: "a" } });
            await flush();

            presenter.form.setMatch("any");

            expect(form.data.where).toEqual({ OR: [{ title_contains: "a" }] });
        });

        it("keeps an unfilled row through an edit of another row and the adopted save", async () => {
            const { presenter } = setup();
            const form = open(presenter, { ...STORED, where: { title_contains: "a" } });
            await flush();
            const query = presenter.form.query;

            query.addRow();
            const [first, second] = query.rows;
            presenter.form.setRowValue(first.key, "b");

            expect(form.data.where).toEqual({ title_contains: "b" });
            expect(query.rows.map(row => row.key)).toEqual([first.key, second.key]);
            expect(query.rows[1].filled).toBe(false);
        });

        it("keeps a removed field's row through an edit of another row", async () => {
            const { presenter } = setup();
            const form = open(presenter, {
                ...STORED,
                where: { AND: [{ title_contains: "a" }, { subtitle: "x" }] }
            });
            await flush();
            const query = presenter.form.query;

            presenter.form.setRowValue(query.rows[0].key, "b");

            expect(form.data.where).toEqual({ AND: [{ title_contains: "b" }, { subtitle: "x" }] });
            expect(query.rows[1].unavailable).toBe("field");
        });

        it("writes valid Raw JSON on commit and keeps the where for invalid JSON", async () => {
            const { presenter } = setup();
            const form = open(presenter, { ...STORED, where: { title_contains: "a" } });
            await flush();
            const query = presenter.form.query;

            query.setMode("raw");
            presenter.form.setRawText("{ nope");
            presenter.form.commitRaw();
            expect(query.rawError).not.toBeNull();
            expect(form.onChange).not.toHaveBeenCalled();

            presenter.form.setRawText(JSON.stringify({ price_gt: 5 }));
            presenter.form.commitRaw();
            expect(form.data.where).toEqual({ price_gt: 5 });

            query.setMode("conditions");
            expect(query.rows.map(row => row.fieldId)).toEqual(["price"]);
        });

        it("writes valid Raw JSON once typing pauses, before any blur", async () => {
            const { presenter } = setup();
            const form = open(presenter, { ...STORED, where: { title_contains: "a" } });
            await flush();
            const query = presenter.form.query;
            vi.useFakeTimers();

            query.setMode("raw");
            query.setRawText(JSON.stringify({ price_gt: 5 }));
            expect(form.onChange).not.toHaveBeenCalled();

            vi.advanceTimersByTime(400);
            expect(form.data.where).toEqual({ price_gt: 5 });
        });

        it("opens a where it cannot show as rows in Raw, untouched", async () => {
            const { presenter } = setup();
            const where = { AND: [{ OR: [{ title: "a" }, { title: "b" }] }, { price_gt: 1 }] };
            const form = open(presenter, { ...STORED, where });
            await flush();

            expect(presenter.form.query.mode).toBe("raw");
            expect(presenter.form.query.representable).toBe(false);
            expect(presenter.form.query.written().where).toEqual(where);
            expect(form.onChange).not.toHaveBeenCalled();
        });
    });

    describe("sort and limit", () => {
        it("reads the stored sort, the default when none is stored", async () => {
            const { presenter } = setup();
            open(presenter, { modelId: "article" });
            await flush();

            expect(presenter.vm.sortField).toBe("firstPublishedOn");
            expect(presenter.vm.sortDirection).toBe("DESC");
        });

        it("reads a stored empty sort as the default", async () => {
            const { presenter } = setup();
            open(presenter, { modelId: "article", sort: [] });
            await flush();

            expect(presenter.vm.sortField).toBe("firstPublishedOn");
            expect(presenter.vm.sortDirection).toBe("DESC");
            expect(presenter.vm.errors.sort).toBeNull();
        });

        it("writes the sort field and the direction", async () => {
            const { presenter } = setup();
            const form = open(presenter, STORED);
            await flush();

            presenter.setSortField("price");
            expect(form.data.sort).toEqual(["price_DESC"]);
            presenter.setSortDirection("ASC");
            expect(form.data.sort).toEqual(["price_ASC"]);
            expect(presenter.vm.sortField).toBe("price");
            expect(presenter.vm.sortDirection).toBe("ASC");
        });

        it("writes an integer limit of at least 1 and removes it otherwise", async () => {
            const { presenter } = setup();
            const form = open(presenter, STORED);
            await flush();

            presenter.form.setLimit("25");
            expect(form.data.limit).toBe(25);
            presenter.form.setLimit("");
            expect("limit" in form.data).toBe(false);
            presenter.form.setLimit("0");
            expect("limit" in form.data).toBe(false);
            expect(presenter.form.limitText).toBe("0");
        });

        it("follows a limit changed from outside", async () => {
            const { presenter } = setup();
            const onChange = vi.fn();
            presenter.init({
                data: STORED,
                errors: {},
                onChange,
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });
            presenter.update({
                data: { ...STORED, limit: 30 },
                errors: {},
                onChange,
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });

            expect(presenter.form.limitText).toBe("30");
        });
    });

    describe("errors", () => {
        it("land on rows through the layout, Sort, Limit and Raw", async () => {
            const { presenter } = setup();
            const where = { AND: [{ title: "a" }, { price_gt: 3 }] };
            open(
                presenter,
                { ...STORED, where },
                {
                    "where.AND.1.price_gt": "Too small.",
                    "sort.0": "Bad sort.",
                    limit: "Bad limit."
                }
            );
            await flush();
            const [title, price] = presenter.form.query.rows;
            const errors = presenter.vm.errors;

            expect(errors.conditions.rows[price.key]).toBe("Too small.");
            expect(errors.conditions.rows[title.key]).toBeUndefined();
            expect(errors.sort).toBe("Bad sort.");
            expect(errors.limit).toBe("Bad limit.");
            expect(errors.raw).toEqual(["where.AND.1.price_gt: Too small."]);
        });

        it("a block error names the area only", async () => {
            const { presenter } = setup();
            const where = { AND: [{ title: "a" }, { price_gt: 3 }] };
            open(presenter, { ...STORED, where }, { where: "Not allowed." });
            await flush();

            expect(presenter.vm.errors.conditions.block).toBe(
                "One of these conditions is no longer allowed. Check each condition."
            );
            expect(presenter.vm.errors.conditions.rows).toEqual({});
        });

        it("an unknown or unsortable sort field is an order no longer available", async () => {
            const { presenter } = setup();
            open(presenter, { ...STORED, sort: ["body_ASC"] }, { "sort.0": "Cannot sort." });
            await flush();

            expect(presenter.vm.errors.sort).toBe(
                "This order is no longer available. Pick another order."
            );

            presenter.setSortField("subtitle");
            expect(presenter.vm.sortField).toBe("subtitle");
            expect(presenter.vm.errors.sort).toBe(
                "This order is no longer available. Pick another order."
            );

            presenter.setSortField("title");
            expect(presenter.vm.errors.sort).toBe("Cannot sort.");
        });

        it("a limit over the maximum, the changed sentence only for the stored limit", async () => {
            const { presenter } = setup();
            open(presenter, { ...STORED, limit: 250 }, { limit: "Too big." });
            await flush();

            expect(presenter.vm.errors.limit).toBe(
                "Use 100 or less. The maximum changed after this rule was saved."
            );

            presenter.form.setLimit("300");
            expect(presenter.vm.errors.limit).toBe("Use 100 or less.");

            presenter.form.setLimit("50");
            expect(presenter.vm.errors.limit).toBe("Too big.");
        });
    });

    describe("kept rows", () => {
        /** The last `onKeep` call's argument. */
        const lastKept = (form: IFormHarness): KeptFormState | null => {
            const calls = form.onKeep.mock.calls;
            return calls[calls.length - 1][0];
        };

        it("keeps where with its rows while a row waits for its value, and nothing once it is filled", async () => {
            const { presenter } = setup();
            const form = open(presenter, { ...STORED, where: { title: "a" } });
            await flush();
            const { query } = presenter.form;
            form.onKeep.mockClear();

            query.addRow();
            const key = query.rows[1].key;
            expect(form.onKeep).not.toHaveBeenCalled();

            query.setField(key, "price");
            expect(lastKept(form)).toEqual({
                unfinished: ["where"],
                state: [{ index: 1, row: expect.objectContaining({ key, fieldId: "price" }) }]
            });

            presenter.form.setRowValue(key, "5");
            expect(lastKept(form)).toBeNull();
        });

        it("keeps a typed but refused value with its row", async () => {
            const { presenter } = setup();
            const form = open(presenter, STORED);
            await flush();
            const { query } = presenter.form;
            query.addRow();
            const key = query.rows[0].key;
            query.setField(key, "price");
            query.setOperator(key, "between");

            query.setValue(key, ["3", ""]);

            const kept = lastKept(form);
            expect(kept?.state).toEqual([
                { index: 0, row: expect.objectContaining({ key, input: ["3", ""] }) }
            ]);
        });

        it("keeps nothing before the fields load", async () => {
            const answer = deferred<DescribeResult>();
            const { presenter } = setup({ describe: () => answer.promise });
            const form = open(presenter, STORED);
            await flush();

            expect(form.onKeep).not.toHaveBeenCalled();

            answer.resolve(Result.ok(description()));
            await flush();
            expect(form.onKeep).toHaveBeenCalledTimes(1);
            expect(lastKept(form)).toBeNull();
        });

        it("keeps nothing new on an unrelated change", async () => {
            const { presenter } = setup();
            const form = open(presenter, STORED);
            await flush();
            const { query } = presenter.form;
            query.addRow();
            query.setField(query.rows[0].key, "price");
            const calls = form.onKeep.mock.calls.length;

            presenter.form.setLimit("20");
            presenter.setSortField("title");

            expect(form.onKeep).toHaveBeenCalledTimes(calls);
        });

        it("does not clear what it kept on dispose", async () => {
            const { presenter } = setup();
            const form = open(presenter, STORED);
            await flush();
            presenter.form.query.addRow();
            presenter.form.query.setField(presenter.form.query.rows[0].key, "price");
            const calls = form.onKeep.mock.calls.length;

            presenter.dispose();

            expect(form.onKeep).toHaveBeenCalledTimes(calls);
        });

        it("brings the kept rows back when mounted again, between the stored ones", async () => {
            const first = setup();
            const where = { AND: [{ title: "a" }, { price_gt: 3 }] };
            const form = open(first.presenter, { ...STORED, where });
            await flush();
            const query = first.presenter.form.query;
            query.addRow();
            const key = query.rows[2].key;
            query.setField(key, "category");
            query.removeRow(query.rows[1].key);
            first.presenter.dispose();
            const kept = lastKept(form);
            expect(kept?.state).toEqual([{ index: 1, row: expect.objectContaining({ key }) }]);

            const second = setup();
            const remounted = open(
                second.presenter,
                { ...STORED, where: { title: "a" } },
                {},
                kept?.state
            );
            await flush();

            const rows = second.presenter.form.query.rows;
            expect(rows.map(row => row.fieldId)).toEqual(["title", "category"]);
            expect(rows[1].key).toBe(key);
            expect(second.presenter.form.query.unfinished).toEqual([key]);
            expect(second.presenter.vm.errors.conditions.rows).toEqual({});
            expect(lastKept(remounted)).toEqual(kept);
        });

        it("shows the kept rows' errors when mounted for a refused save", async () => {
            const kept = [
                {
                    index: 5,
                    row: {
                        key: "kept-row",
                        fieldId: "category",
                        operator: "eq",
                        value: null,
                        filled: false,
                        unavailable: null,
                        untouched: false
                    }
                }
            ];
            const answer = deferred<DescribeResult>();
            const { presenter } = setup({ describe: () => answer.promise });
            open(presenter, { ...STORED, where: { title: "a" } }, {}, kept, true);
            await flush();
            expect(presenter.form.query.rows.map(row => row.key)[1]).toBe("kept-row");

            answer.resolve(Result.ok(description()));
            await flush();

            expect(presenter.vm.errors.conditions.rows).toEqual({ "kept-row": "Choose a value." });
        });

        it("keeps the rows without unfinished keys when the model can't be described", async () => {
            const kept = [
                {
                    index: 0,
                    row: {
                        key: "kept-row",
                        fieldId: "price",
                        operator: "eq",
                        value: null,
                        filled: false,
                        unavailable: null,
                        untouched: false
                    }
                }
            ];
            const { presenter } = setup({
                describe: async () => Result.fail(new DomainError({ message: "No access." }))
            });
            const form = open(presenter, STORED, {}, kept);
            await flush();

            expect(lastKept(form)).toEqual({
                unfinished: [],
                state: [{ index: 0, row: expect.objectContaining({ key: "kept-row" }) }]
            });
        });

        it("keeps the rows without unfinished keys without a model", async () => {
            const kept = [
                {
                    index: 0,
                    row: {
                        key: "kept-row",
                        fieldId: "price",
                        operator: "eq",
                        value: null,
                        filled: false,
                        unavailable: null,
                        untouched: false
                    }
                }
            ];
            const { presenter } = setup();
            const form = open(presenter, { limit: 10 }, {}, kept);

            expect(lastKept(form)).toEqual({
                unfinished: [],
                state: [{ index: 0, row: expect.objectContaining({ key: "kept-row" }) }]
            });
        });

        it("ignores a kept state that is not rows", async () => {
            const { presenter } = setup();
            open(presenter, { ...STORED, where: { title: "a" } }, {}, { rows: "x" });
            await flush();

            expect(presenter.form.query.rows).toHaveLength(1);
        });

        it("keeps nothing at once on a model change", async () => {
            const { presenter } = setup();
            const form = open(presenter, STORED);
            await flush();
            const { query } = presenter.form;
            query.addRow();
            query.setField(query.rows[0].key, "price");
            expect(lastKept(form)?.unfinished).toEqual(["where"]);

            form.pickModel("product");

            expect(lastKept(form)).toBeNull();
        });

        it("reveals the empty value errors and drops the untouched rows on a save", async () => {
            const { presenter } = setup();
            const form = open(presenter, { ...STORED, where: { title: "a" } });
            await flush();
            const { query } = presenter.form;
            query.addRow();
            const key = query.rows[1].key;
            query.setField(key, "category");
            query.addRow();
            expect(presenter.vm.errors.conditions.rows).toEqual({});

            form.save();

            expect(query.rows.map(row => row.key)).toEqual([query.rows[0].key, key]);
            expect(presenter.vm.errors.conditions.rows).toEqual({ [key]: "Choose a value." });
        });

        it("does not reveal on the first props", async () => {
            const { presenter } = setup();
            open(presenter, STORED);
            await flush();
            presenter.form.query.addRow();

            presenter.update({
                data: STORED,
                errors: {},
                onChange: vi.fn(),
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });

            expect(presenter.form.query.rows).toHaveLength(1);
        });
    });

    describe("query commands", () => {
        it("write each edit once, without another describe or folder read", async () => {
            const { presenter, describe, folders } = setup();
            const form = open(presenter, STORED);
            await flush();

            presenter.form.addRow();
            expect(form.onChange).not.toHaveBeenCalled();
            const [row] = presenter.form.query.rows;
            presenter.form.setRowField(row.key, "title");
            presenter.form.setRowOperator(row.key, "contains");
            presenter.form.setRowValue(row.key, "a");
            presenter.form.setMatch("any");
            presenter.form.removeRow(row.key);
            await flush();

            expect(form.onChange.mock.calls.map(([data]) => data.where)).toEqual([
                { title_contains: "a" },
                { OR: [{ title_contains: "a" }] },
                undefined
            ]);
            expect(describe).toHaveBeenCalledTimes(1);
            expect(folders).toHaveBeenCalledTimes(1);
        });

        it("write the raw text on blur only", async () => {
            const { presenter } = setup();
            const form = open(presenter, { ...STORED, where: { title_contains: "a" } });
            await flush();

            presenter.form.setMode("raw");
            presenter.form.setRawText(JSON.stringify({ price_gt: 5 }));
            expect(form.onChange).not.toHaveBeenCalled();
            presenter.form.commitRaw();

            expect(form.onChange).toHaveBeenCalledTimes(1);
            expect(form.data.where).toEqual({ price_gt: 5 });
        });

        it("report the kept rows before the write", async () => {
            const { presenter } = setup();
            const calls: string[] = [];
            const form = open(presenter, STORED);
            await flush();
            presenter.form.addRow();
            const [row] = presenter.form.query.rows;
            presenter.form.setRowField(row.key, "title");
            presenter.form.setRowOperator(row.key, "contains");
            form.onKeep.mockImplementation(() => calls.push("keep"));
            form.onChange.mockImplementation(() => calls.push("change"));

            presenter.form.setRowValue(row.key, "a");

            expect(calls).toEqual(["keep", "change"]);
        });
    });

    describe("view values", () => {
        it("show the fields once the folders answer", async () => {
            const folders = deferred<FoldersResult>();
            const { presenter } = setup({ folders: () => folders.promise });
            const shown: boolean[] = [];
            const stop = reaction(
                () => presenter.vm.described,
                described => shown.push(described)
            );
            open(presenter, STORED);
            await flush();
            expect(presenter.vm.described).toBe(false);

            folders.resolve(Result.ok(FOLDERS));
            await flush();
            stop();

            expect(shown).toEqual([true]);
        });

        it("follow the stored sort field with its options and order words", async () => {
            const { presenter } = setup();
            const form = open(presenter, { ...STORED, sort: ["gone_ASC"] });
            await flush();
            const orders: string[] = [];
            const stop = reaction(
                () => presenter.vm.orderOptions.map(option => option.label).join(","),
                labels => orders.push(labels)
            );
            expect(presenter.vm.sortOptions.at(-1)).toEqual({
                label: "gone (not available)",
                value: "gone"
            });

            presenter.setSortField("price");
            presenter.setSortField("title");
            stop();

            expect(orders).toEqual(["Smallest first,Largest first", "A to Z,Z to A"]);
            expect(form.data.sort).toEqual(["title_ASC"]);
            expect(presenter.vm.sortOptions.map(option => option.value)).toEqual([
                "title",
                "price",
                "category",
                "createdOn",
                "firstPublishedOn"
            ]);
        });
    });
});
