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
import { WbPageListFormPresenterFeature } from "./feature.js";
import type { WbPageListFormPresenter } from "./abstractions.js";

type DescribeResult = Result<unknown, DomainError>;
type FoldersResult = Result<FolderOption[], DomainError>;

interface IDeferred<T> {
    promise: Promise<T>;
    resolve: (value: T) => void;
}

interface ISetupOptions {
    describe?: () => Promise<DescribeResult>;
    folders?: () => Promise<FoldersResult>;
}

interface ISetup {
    presenter: WbPageListFormPresenter.Interface;
    describe: ReturnType<typeof vi.fn>;
    folders: ReturnType<typeof vi.fn>;
}

interface IFieldFixture {
    id: string;
    label: string;
    valueType: string;
    operators: string[];
    sortable: boolean;
}

interface IDescriptionFixture {
    fields: IFieldFixture[];
    maxLimit: number;
}

interface IFormHarness {
    data: Record<string, unknown>;
    onChange: Mock<(data: Record<string, unknown>) => void>;
    onKeep: Mock<(state: KeptFormState | null) => void>;
    saveAttempt: number;
    /** A save of the editor: the same props with the next save attempt. */
    save: () => void;
}

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

/** As `WbPageListNodeType.describe()` answers. */
const description = (
    patch: Partial<Record<string, Partial<IFieldFixture>>> = {},
    maxLimit = 100
): IDescriptionFixture => {
    const fields: IFieldFixture[] = [
        {
            id: "path",
            label: "Path",
            valueType: "text",
            operators: ["eq", "startsWith"],
            sortable: false
        },
        {
            id: "title",
            label: "Title",
            valueType: "text",
            operators: ["eq", "contains"],
            sortable: false
        },
        { id: "folderId", label: "Folder", valueType: "text", operators: ["eq"], sortable: false },
        {
            id: "publishedOn",
            label: "Published on",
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
    const describe = vi.fn(
        options.describe ?? (async (): Promise<DescribeResult> => Result.ok(description()))
    );
    const folders = vi.fn(
        options.folders ?? (async (): Promise<FoldersResult> => Result.ok(FOLDERS))
    );
    const container = new Container();
    container.registerInstance(DescribeNodeTypeUseCase, {
        execute: describe
    } as unknown as DescribeNodeTypeUseCase.Interface);
    container.registerInstance(ListFolderOptionsUseCase, {
        execute: folders
    } as unknown as ListFolderOptionsUseCase.Interface);
    WbPageListFormPresenterFeature.register(container);
    const { presenter } = WbPageListFormPresenterFeature.resolve(container);
    return { presenter, describe, folders };
};

/** Lets pending promise callbacks run. */
const flush = async (): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve, 0));
};

/** Inits the presenter with data and feeds every `onChange` back as the next props (adopted). */
const open = (
    presenter: WbPageListFormPresenter.Interface,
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
    const harness: IFormHarness = {
        data,
        onChange: vi.fn<(data: Record<string, unknown>) => void>(),
        onKeep: vi.fn<(state: KeptFormState | null) => void>(),
        saveAttempt: 0,
        save: () => {
            harness.saveAttempt += 1;
            follow();
        }
    };
    const onChange = (next: Record<string, unknown>): void => {
        harness.data = next;
        harness.onChange(next);
        follow();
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

describe("WbPageListFormPresenter", () => {
    describe("fields", () => {
        it("are the described fields without folderId and publishedOn, never with empty operators", async () => {
            const { presenter, describe, folders } = setup();
            open(presenter, {});
            expect(presenter.vm.loading).toBe(true);
            await flush();

            expect(describe).toHaveBeenCalledWith("wbPageList");
            expect(folders).toHaveBeenCalledWith("wb:page");
            expect(presenter.vm.loading).toBe(false);
            expect(presenter.vm.fields.map(field => field.id)).toEqual(["path", "title"]);
            expect(presenter.vm.fields.some(field => field.emptyOperators)).toBe(false);
            expect(presenter.vm.maxLimit).toBe(100);
            expect(presenter.vm.folders).toEqual(FOLDERS);
        });

        it("marks a disallowed row only after the describe answer", async () => {
            const answer = deferred<DescribeResult>();
            const { presenter } = setup({ describe: () => answer.promise });
            open(presenter, { where: { title_startsWith: "Team" } });
            expect(presenter.form.query.rows[0].unavailable).toBeNull();
            expect(presenter.vm.errors.conditions.rows).toEqual({});

            answer.resolve(Result.ok(description()));
            await flush();

            const row = presenter.form.query.rows[0];
            expect(row.unavailable).toBe("operator");
            expect(presenter.vm.errors.conditions.rows[row.key]).toBe(
                'The condition "Title starts with" is no longer allowed.'
            );
        });

        it("shows a failed describe's text and marks no row", async () => {
            const { presenter } = setup({
                describe: async () => Result.fail(new DomainError({ message: "No access." }))
            });
            open(presenter, { where: { title_startsWith: "Team" } });
            await flush();

            expect(presenter.vm.loading).toBe(false);
            expect(presenter.vm.describeError).toBe("No access.");
            expect(presenter.vm.fields).toEqual([]);
            expect(presenter.form.query.rows[0].unavailable).toBeNull();
            expect(presenter.vm.errors.conditions.rows).toEqual({});
        });

        it("drops a describe or folder answer that returns after dispose", async () => {
            const fieldsAnswer = deferred<DescribeResult>();
            const foldersAnswer = deferred<FoldersResult>();
            const { presenter } = setup({
                describe: () => fieldsAnswer.promise,
                folders: () => foldersAnswer.promise
            });
            open(presenter, {});
            presenter.dispose();

            fieldsAnswer.resolve(Result.ok(description()));
            foldersAnswer.resolve(Result.ok(FOLDERS));
            await flush();

            expect(presenter.vm.fields).toEqual([]);
            expect(presenter.vm.folders).toEqual([]);
            expect(presenter.vm.loading).toBe(false);
        });

        it("drops the first load's answers once a newer load runs", async () => {
            const answers = [deferred<DescribeResult>(), deferred<DescribeResult>()];
            let call = 0;
            const { presenter } = setup({ describe: () => answers[call++].promise });
            open(presenter, {});
            open(presenter, {});

            answers[1].resolve(Result.ok(description({}, 50)));
            await flush();
            answers[0].resolve(Result.ok(description({}, 20)));
            await flush();

            expect(presenter.vm.maxLimit).toBe(50);
        });

        it("marks the folders loading until their answer or a failure", async () => {
            const answer = deferred<FoldersResult>();
            const { presenter } = setup({ folders: () => answer.promise });
            open(presenter, {});
            expect(presenter.vm.foldersLoading).toBe(true);

            answer.resolve(Result.ok(FOLDERS));
            await flush();
            expect(presenter.vm.foldersLoading).toBe(false);

            const failed = setup({
                folders: async () => Result.fail(new DomainError({ message: "Folders failed." }))
            });
            open(failed.presenter, {});
            await flush();
            expect(failed.presenter.vm.foldersLoading).toBe(false);
        });

        it("is not loading folders after dispose", () => {
            const { presenter } = setup({ folders: () => deferred<FoldersResult>().promise });
            open(presenter, {});

            presenter.dispose();

            expect(presenter.vm.foldersLoading).toBe(false);
        });

        it("shows a failed folder read's text with no options", async () => {
            const { presenter } = setup({
                folders: async () => Result.fail(new DomainError({ message: "Folders failed." }))
            });
            open(presenter, {});
            await flush();

            expect(presenter.vm.folders).toEqual([]);
            expect(presenter.vm.foldersError).toBe("Folders failed.");
        });
    });

    describe("conditions", () => {
        it("opens a stored OR in Raw, untouched", async () => {
            const { presenter } = setup();
            const where = { OR: [{ title_contains: "a" }, { path: "/b" }] };
            const form = open(presenter, { where });
            await flush();

            expect(presenter.form.query.mode).toBe("raw");
            expect(presenter.form.query.representable).toBe(false);
            expect(presenter.form.query.written().where).toEqual(where);
            expect(form.onChange).not.toHaveBeenCalled();
        });

        it("offers all only", async () => {
            const { presenter } = setup();
            open(presenter, { where: { title_contains: "a" } });
            await flush();

            presenter.form.query.setMatch("any");
            expect(presenter.form.query.match).toBe("all");
        });

        it("keeps an unfilled row through an edit of another row and the adopted save", async () => {
            const { presenter } = setup();
            const form = open(presenter, { where: { title_contains: "a" } });
            await flush();
            const query = presenter.form.query;

            query.addRow();
            const [first, second] = query.rows;
            presenter.form.setRowValue(first.key, "b");

            expect(form.data.where).toEqual({ title_contains: "b" });
            expect(query.rows.map(row => row.key)).toEqual([first.key, second.key]);
            expect(query.rows[1].filled).toBe(false);
        });

        it("writes nothing for an edit that leaves the where unchanged", async () => {
            const { presenter } = setup();
            const form = open(presenter, { where: { title_contains: "a" } });
            await flush();

            presenter.form.addRow();
            const added = presenter.form.query.rows[1];
            presenter.form.setRowField(added.key, "title");

            expect(form.onChange).not.toHaveBeenCalled();
        });

        it("switches to Raw with the folder entry inside the JSON and back", async () => {
            const { presenter } = setup();
            const where = { AND: [{ title_contains: "a" }, { folderId: "company" }] };
            open(presenter, { where });
            await flush();
            const query = presenter.form.query;

            query.setMode("raw");
            expect(JSON.parse(query.rawText)).toEqual(where);

            presenter.form.setRawText(JSON.stringify({ path: "/x", folderId: "products" }));
            presenter.form.commitRaw();
            query.setMode("conditions");

            expect(query.mode).toBe("conditions");
            expect(presenter.vm.folderId).toBe("products");
            expect(query.rows.map(row => row.fieldId)).toEqual(["path"]);
        });
    });

    describe("raw filter", () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it("writes valid Raw JSON once typing pauses, before any blur", async () => {
            const { presenter } = setup();
            const form = open(presenter, { where: { title_contains: "a" } });
            await flush();
            const query = presenter.form.query;
            vi.useFakeTimers();

            query.setMode("raw");
            query.setRawText(JSON.stringify({ price_gt: 5 }));
            expect(form.onChange).not.toHaveBeenCalled();

            vi.advanceTimersByTime(400);
            expect(form.data.where).toEqual({ price_gt: 5 });
        });
    });

    describe("folder", () => {
        it("writes the folder entry alone without conditions and clears it for all folders", async () => {
            const { presenter } = setup();
            const form = open(presenter, { sort: ["publishedOn_DESC"], limit: 10 });
            await flush();

            presenter.setFolder("company");
            expect(form.data).toEqual({
                sort: ["publishedOn_DESC"],
                limit: 10,
                where: { folderId: "company" }
            });
            expect(presenter.vm.folderId).toBe("company");

            presenter.setFolder(null);
            expect(form.data).toEqual({ sort: ["publishedOn_DESC"], limit: 10 });
            expect(presenter.vm.folderId).toBeNull();
        });

        it("writes the folder entry last with conditions", async () => {
            const { presenter } = setup();
            const form = open(presenter, { where: { title_contains: "a" } });
            await flush();

            presenter.setFolder("company");

            expect(form.data.where).toEqual({
                AND: [{ title_contains: "a" }, { folderId: "company" }]
            });
        });

        it("keeps the root or a deleted folder through an edit of a row", async () => {
            const { presenter } = setup();
            const form = open(presenter, {
                where: { AND: [{ title_contains: "a" }, { folderId: "root" }] }
            });
            await flush();
            const query = presenter.form.query;
            expect(presenter.vm.folderId).toBe("root");

            presenter.form.setRowValue(query.rows[0].key, "b");

            expect(form.data.where).toEqual({
                AND: [{ title_contains: "b" }, { folderId: "root" }]
            });
        });
    });

    describe("order and limit", () => {
        it("writes sort", async () => {
            const { presenter } = setup();
            const form = open(presenter, { sort: ["publishedOn_DESC"] });
            await flush();
            expect(presenter.vm.sort).toBe("publishedOn_DESC");

            presenter.setSort("publishedOn_ASC");

            expect(form.data.sort).toEqual(["publishedOn_ASC"]);
            expect(presenter.vm.sort).toBe("publishedOn_ASC");
        });

        it("reads a stored empty sort as the default order", async () => {
            const { presenter } = setup();
            open(presenter, { sort: [] });
            await flush();

            expect(presenter.vm.sort).toBe("publishedOn_DESC");
            expect(presenter.vm.errors.sort).toBeNull();
        });

        it("writes an integer limit and removes it for an empty or non-integer value", async () => {
            const { presenter } = setup();
            const form = open(presenter, { limit: 10 });
            await flush();
            expect(presenter.form.limitText).toBe("10");

            presenter.form.setLimit("25");
            expect(form.data.limit).toBe(25);

            presenter.form.setLimit("");
            expect("limit" in form.data).toBe(false);
            expect(presenter.form.limitText).toBe("");

            presenter.form.setLimit("2.5");
            expect("limit" in form.data).toBe(false);
            expect(presenter.form.limitText).toBe("2.5");
        });

        it("follows a limit changed from outside", async () => {
            const { presenter } = setup();
            const onChange = vi.fn();
            const onKeep = vi.fn();
            presenter.init({
                data: { limit: 10 },
                errors: {},
                onChange,
                onKeep,
                kept: null,
                showUnfinished: false,
                saveAttempt: 0
            });
            presenter.update({
                data: { limit: 30 },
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
        it("land on rows through the layout, Folder (also flat), Order, Limit and Raw", async () => {
            const { presenter } = setup();
            const where = { AND: [{ path: "/a" }, { title_contains: "b" }, { folderId: "x" }] };
            open(
                presenter,
                { where },
                {
                    "where.AND.1.title_contains": "Too long.",
                    "where.AND.2.folderId": "Bad folder.",
                    "sort.0": "Bad sort.",
                    limit: "Bad limit."
                }
            );
            await flush();
            const [path, title] = presenter.form.query.rows;
            const errors = presenter.vm.errors;

            expect(errors.conditions.rows[title.key]).toBe("Too long.");
            expect(errors.conditions.rows[path.key]).toBeUndefined();
            expect(errors.folder).toBe("Bad folder.");
            expect(errors.sort).toBe("Bad sort.");
            expect(errors.limit).toBe("Bad limit.");
            expect(errors.raw).toEqual([
                "where.AND.1.title_contains: Too long.",
                "where.AND.2.folderId: Bad folder."
            ]);
        });

        it("puts an error on a flat where.folderId on Folder", async () => {
            const { presenter } = setup();
            open(presenter, { where: { folderId: "x" } }, { "where.folderId": "Bad folder." });
            await flush();

            expect(presenter.vm.errors.folder).toBe("Bad folder.");
            expect(presenter.vm.errors.conditions.block).toBeNull();
        });

        describe("invalid states", () => {
            const company = { AND: [{ path_startsWith: "/company/" }, { title_contains: "Team" }] };

            it("A: a block error names the area only", async () => {
                const { presenter } = setup();
                open(presenter, { where: company }, { where: "Not allowed." });
                await flush();

                expect(presenter.vm.errors.conditions.block).toBe(
                    "One of these conditions is no longer allowed. Check each condition."
                );
                expect(presenter.vm.errors.conditions.rows).toEqual({});
            });

            it("B: a row the editor found", async () => {
                const { presenter } = setup({
                    describe: async () => Result.ok(description({ title: { operators: ["eq"] } }))
                });
                open(presenter, { where: company }, { where: "Not allowed." });
                await flush();
                const [path, title] = presenter.form.query.rows;

                expect(presenter.vm.errors.conditions.rows[title.key]).toBe(
                    'The condition "Title contains" is no longer allowed.'
                );
                expect(presenter.vm.errors.conditions.rows[path.key]).toBeUndefined();
            });

            it("C: an order no longer available", async () => {
                const { presenter } = setup({
                    describe: async () =>
                        Result.ok(description({ publishedOn: { sortable: false } }))
                });
                open(presenter, { sort: ["publishedOn_DESC"] });
                await flush();

                expect(presenter.vm.errors.sort).toBe(
                    "This order is no longer available. Pick another order."
                );
            });

            it("C: a stored order that is neither of the two", async () => {
                const { presenter } = setup();
                open(presenter, { sort: ["title_ASC"] });
                await flush();

                expect(presenter.vm.sort).toBeNull();
                expect(presenter.vm.errors.sort).toBe(
                    "This order is no longer available. Pick another order."
                );
            });

            it("D: a limit over the maximum, the changed sentence only for the stored limit", async () => {
                const { presenter } = setup();
                open(presenter, { limit: 250 }, { limit: "Too big." });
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
    });

    describe("kept rows", () => {
        /** The last `onKeep` call's argument. */
        const lastKept = (form: IFormHarness): KeptFormState | null => {
            const calls = form.onKeep.mock.calls;
            return calls[calls.length - 1][0];
        };

        const keptRow = (index: number) => ({
            index,
            row: {
                key: "kept-row",
                fieldId: "title",
                operator: "eq",
                value: null,
                filled: false,
                unavailable: null,
                untouched: false
            }
        });

        it("keeps where with its rows while a row waits for its value, and nothing once it is filled", async () => {
            const { presenter } = setup();
            const form = open(presenter, {});
            await flush();
            const { query } = presenter.form;
            form.onKeep.mockClear();
            query.addRow();
            expect(form.onKeep).not.toHaveBeenCalled();

            const key = query.rows[0].key;
            query.setField(key, "title");
            expect(lastKept(form)).toEqual({
                unfinished: ["where"],
                state: [{ index: 0, row: expect.objectContaining({ key, fieldId: "title" }) }]
            });

            presenter.form.setRowValue(key, "a");
            expect(lastKept(form)).toBeNull();
        });

        it("keeps a typed but refused value with its row", async () => {
            const { presenter } = setup({
                describe: async () =>
                    Result.ok(
                        description({
                            title: { valueType: "number", operators: ["eq", "between"] }
                        })
                    )
            });
            const form = open(presenter, {});
            await flush();
            const { query } = presenter.form;
            query.addRow();
            const key = query.rows[0].key;
            query.setField(key, "title");
            query.setOperator(key, "between");

            query.setValue(key, ["3", ""]);

            const kept = lastKept(form);
            expect(kept?.state).toEqual([
                { index: 0, row: expect.objectContaining({ key, input: ["3", ""] }) }
            ]);
        });

        it("ignores a kept state that is not rows", async () => {
            const { presenter } = setup();
            open(presenter, { where: { path: "/a" } }, {}, { rows: "x" });
            await flush();

            expect(presenter.form.query.rows).toHaveLength(1);
        });

        it("keeps nothing before the fields and folders load", async () => {
            const answer = deferred<FoldersResult>();
            const { presenter } = setup({ folders: () => answer.promise });
            const form = open(presenter, {});
            await flush();

            expect(form.onKeep).not.toHaveBeenCalled();

            answer.resolve(Result.ok(FOLDERS));
            await flush();
            expect(form.onKeep).toHaveBeenCalledTimes(1);
            expect(lastKept(form)).toBeNull();
        });

        it("keeps nothing new on an unrelated change", async () => {
            const { presenter } = setup();
            const form = open(presenter, {});
            await flush();
            const { query } = presenter.form;
            query.addRow();
            query.setField(query.rows[0].key, "title");
            const calls = form.onKeep.mock.calls.length;

            presenter.form.setLimit("20");
            presenter.setSort("publishedOn_ASC");

            expect(form.onKeep).toHaveBeenCalledTimes(calls);
        });

        it("does not clear what it kept on dispose", async () => {
            const { presenter } = setup();
            const form = open(presenter, {});
            await flush();
            presenter.form.query.addRow();
            presenter.form.query.setField(presenter.form.query.rows[0].key, "title");
            const calls = form.onKeep.mock.calls.length;

            presenter.dispose();

            expect(form.onKeep).toHaveBeenCalledTimes(calls);
        });

        it("brings the kept rows back when mounted again", async () => {
            const { presenter } = setup();
            const form = open(presenter, { where: { path: "/a" } }, {}, [keptRow(0)]);
            await flush();

            const rows = presenter.form.query.rows;
            expect(rows.map(row => row.key)[0]).toBe("kept-row");
            expect(rows[1].fieldId).toBe("path");
            expect(presenter.form.query.unfinished).toEqual(["kept-row"]);
            expect(presenter.vm.errors.conditions.rows).toEqual({});
            expect(lastKept(form)).toEqual({
                unfinished: ["where"],
                state: [{ index: 0, row: expect.objectContaining({ key: "kept-row" }) }]
            });
        });

        it("shows the kept rows' errors when mounted for a refused save", async () => {
            const { presenter } = setup();
            open(presenter, { where: { path: "/a" } }, {}, [keptRow(9)], true);
            await flush();

            expect(presenter.form.query.rows.map(row => row.key)).toEqual([
                presenter.form.query.rows[0].key,
                "kept-row"
            ]);
            expect(presenter.vm.errors.conditions.rows).toEqual({ "kept-row": "Enter a value." });
        });

        it("keeps the rows without unfinished keys when the fields can't be described", async () => {
            const { presenter } = setup({
                describe: async () => Result.fail(new DomainError({ message: "No access." }))
            });
            const form = open(presenter, {}, {}, [keptRow(0)]);
            await flush();

            expect(lastKept(form)).toEqual({
                unfinished: [],
                state: [{ index: 0, row: expect.objectContaining({ key: "kept-row" }) }]
            });
        });

        it("reveals on a save and keeps the folder with match all", async () => {
            const { presenter } = setup();
            const form = open(presenter, {
                where: { AND: [{ folderId: "company" }, { path: "/a" }] }
            });
            await flush();
            const { query } = presenter.form;
            query.addRow();
            const key = query.rows[1].key;
            presenter.form.setRowField(key, "title");
            query.addRow();

            form.save();

            expect(query.rows.map(row => row.key)).toEqual([query.rows[0].key, key]);
            expect(presenter.vm.errors.conditions.rows).toEqual({ [key]: "Enter a value." });
            expect(query.match).toBe("all");
            expect(presenter.vm.folderId).toBe("company");
            const where = query.written().where;
            expect(where?.AND).toEqual(
                expect.arrayContaining([{ folderId: "company" }, { path: "/a" }])
            );
        });
    });

    describe("query commands", () => {
        it("write each edit once, without another describe or folder read", async () => {
            const { presenter, describe, folders } = setup();
            const form = open(presenter, {});
            await flush();

            presenter.form.addRow();
            expect(form.onChange).not.toHaveBeenCalled();
            const [row] = presenter.form.query.rows;
            presenter.form.setRowField(row.key, "title");
            presenter.form.setRowOperator(row.key, "contains");
            presenter.form.setRowValue(row.key, "a");
            presenter.form.removeRow(row.key);
            await flush();

            expect(form.onChange.mock.calls.map(([data]) => data.where)).toEqual([
                { title_contains: "a" },
                undefined
            ]);
            expect(describe).toHaveBeenCalledTimes(1);
            expect(folders).toHaveBeenCalledTimes(1);
        });

        it("write the raw text on blur only", async () => {
            const { presenter } = setup();
            const form = open(presenter, { where: { title_contains: "a" } });
            await flush();

            presenter.form.setMode("raw");
            presenter.form.setRawText(JSON.stringify({ path: "/x" }));
            expect(form.onChange).not.toHaveBeenCalled();
            presenter.form.commitRaw();

            expect(form.onChange).toHaveBeenCalledTimes(1);
            expect(form.data.where).toEqual({ path: "/x" });
        });

        it("report the kept rows before the write", async () => {
            const { presenter } = setup();
            const calls: string[] = [];
            const form = open(presenter, {});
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

    describe("folder select", () => {
        it("takes the All folders option as no folder", async () => {
            const { presenter } = setup();
            const form = open(presenter, { where: { folderId: "company" } });
            await flush();
            expect(presenter.vm.folderValue).toBe("company");

            presenter.selectFolder("__all__");

            expect(form.data.where).toBeUndefined();
            expect(presenter.vm.folderValue).toBe("__all__");
        });

        it("lists a stored folder it cannot show once the folders answer", async () => {
            const answer = deferred<FoldersResult>();
            const { presenter } = setup({ folders: () => answer.promise });
            open(presenter, { where: { folderId: "gone" } });
            const values: string[] = [];
            const stop = reaction(
                () => presenter.vm.folderOptions.map(option => option.value).join(","),
                joined => values.push(joined)
            );
            expect(presenter.vm.folderOptions.map(option => option.value)).toEqual([
                "__all__",
                "root"
            ]);

            answer.resolve(Result.ok(FOLDERS));
            await flush();
            stop();

            expect(values).toEqual(["__all__,root,company,products,gone"]);
            expect(presenter.vm.folderOptions.at(-1)).toEqual({
                label: "gone (not available)",
                value: "gone"
            });
        });

        it("shows the failed folder read's message as the folder error", async () => {
            const { presenter } = setup({
                folders: async () => Result.fail(new DomainError({ message: "No access." }))
            });
            open(presenter, {});
            await flush();

            expect(presenter.vm.folderError).toBe("No access.");
        });
    });

    describe("setSort", () => {
        it("ignores a value that is not a page list order", async () => {
            const { presenter } = setup();
            const form = open(presenter, {});
            await flush();

            presenter.setSort("title_ASC");

            expect(form.onChange).not.toHaveBeenCalled();
        });
    });
});
