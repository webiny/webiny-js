// @vitest-environment jsdom
import React from "react";
import { useCallback } from "react";
import { useState } from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { DiContainerProvider } from "@webiny/app";
// Keep after `@webiny/app` (see CmsModelForm.test.tsx).
import { AdminUiProvider } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions/index.js";
import type { FolderOption } from "@webiny/navigation-menus/admin/domain/FolderOption.js";
import { ModelOptionsPresenterFeature } from "~/admin/presentation/ModelOptions/feature.js";
import { CmsEntryListFormPresenterFeature } from "~/admin/presentation/CmsEntryListForm/feature.js";
import { CmsEntryListForm } from "./CmsEntryListForm.js";
import { CmsEntryListLeadForm } from "./CmsEntryListLeadForm.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/add.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning_amber.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));

type DescribeResult = Result<unknown, DomainError>;
type FoldersResult = Result<FolderOption[], DomainError>;

interface ISetupOptions {
    data?: Record<string, unknown>;
    errors?: Record<string, string>;
    readOnly?: boolean;
    describe?: DescribeResult;
    folders?: () => Promise<FoldersResult>;
}

interface IDeferred<T> {
    promise: Promise<T>;
    resolve: (value: T) => void;
}

const deferred = <T,>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

interface ISetup {
    onChange: ReturnType<typeof vi.fn>;
    describe: ReturnType<typeof vi.fn>;
}

interface IHarnessProps {
    initial: Record<string, unknown>;
    errors: Record<string, string>;
    readOnly: boolean;
    onChange: (data: Record<string, unknown>) => void;
}

const MODELS = {
    models: [
        { modelId: "article", name: "Article" },
        { modelId: "product", name: "Product" }
    ]
};

const DESCRIPTION = {
    fields: [
        {
            id: "title",
            label: "Title",
            valueType: "text",
            operators: ["eq", "not", "contains"],
            sortable: true
        },
        {
            id: "body",
            label: "Body",
            valueType: "text",
            operators: ["contains"],
            sortable: false
        },
        { id: "folderId", label: "Folder", valueType: "text", operators: ["eq"], sortable: false },
        {
            id: "price",
            label: "Price",
            valueType: "number",
            operators: ["eq"],
            sortable: true
        },
        {
            id: "category",
            label: "Category",
            valueType: "choice",
            operators: ["eq"],
            sortable: true,
            options: [{ label: "News", value: "news" }]
        },
        {
            id: "publishDate",
            label: "Publish date",
            valueType: "dateOnly",
            operators: ["eq", "lt"],
            sortable: true
        },
        {
            id: "firstPublishedOn",
            label: "First published on",
            valueType: "date",
            operators: [],
            sortable: true
        }
    ],
    maxLimit: 100
};

const FOLDERS: FolderOption[] = [{ id: "company", label: "Company" }];

const STORED = { modelId: "article", sort: ["firstPublishedOn_DESC"], limit: 10 };

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
    Element.prototype.scrollIntoView ??= () => undefined;
});

afterEach(() => {
    cleanup();
});

/**
 * The lead form, then the data form, with the same props; feeds every change back as the next
 * props, as the editor does.
 */
const Harness = (props: IHarnessProps) => {
    const [data, setData] = useState(props.initial);
    const { onChange: report } = props;
    const onChange = useCallback(
        (next: Record<string, unknown>) => {
            setData(next);
            report(next);
        },
        [report]
    );
    const formProps: NodeDataFormProps = {
        node: { id: "n1", type: "cmsEntryList", data, extensions: {}, children: [] },
        data,
        onChange,
        errors: props.errors,
        readOnly: props.readOnly,
        language: null,
        onTargetTitle: () => undefined,
        languageLabel: (code: string | null) => code ?? "Any language",
        onKeep: () => undefined,
        kept: null,
        showUnfinished: false,
        saveAttempt: 0
    };
    return (
        <>
            <CmsEntryListLeadForm {...formProps} />
            <CmsEntryListForm {...formProps} />
        </>
    );
};

const setup = (options: ISetupOptions = {}): ISetup => {
    const container = new Container();
    const describe = vi.fn(async (type: string) => {
        if (type === "cmsModel") {
            return Result.ok(MODELS);
        }
        return options.describe ?? Result.ok(DESCRIPTION);
    });
    container.registerInstance(DescribeNodeTypeUseCase, {
        execute: describe
    } as unknown as DescribeNodeTypeUseCase.Interface);
    const folders = async (): Promise<FoldersResult> => Result.ok(FOLDERS);
    container.registerInstance(ListFolderOptionsUseCase, {
        execute: options.folders ?? folders
    } as unknown as ListFolderOptionsUseCase.Interface);
    ModelOptionsPresenterFeature.register(container);
    CmsEntryListFormPresenterFeature.register(container);
    const onChange = vi.fn();
    render(
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <Harness
                    initial={options.data ?? STORED}
                    errors={options.errors ?? {}}
                    readOnly={options.readOnly ?? false}
                    onChange={onChange}
                />
            </DiContainerProvider>
        </AdminUiProvider>
    );
    return { onChange, describe };
};

const radio = (name: string): HTMLButtonElement =>
    screen.getByRole("radio", { name }) as HTMLButtonElement;

const combobox = (name: RegExp): HTMLButtonElement =>
    screen.getByRole("combobox", { name }) as HTMLButtonElement;

const limitInput = (): HTMLInputElement =>
    screen.getByRole("spinbutton", { name: "Limit" }) as HTMLInputElement;

const pick = async (select: RegExp, label: string): Promise<void> => {
    await waitFor(() => expect(combobox(select).disabled).toBe(false));
    act(() => {
        fireEvent.keyDown(combobox(select), { key: "Enter" });
    });
    const option = await screen.findByRole("option", { name: label });
    act(() => {
        fireEvent.keyDown(option, { key: "Enter" });
    });
};

/** `a` comes before `b` in the document. */
const isBefore = (a: HTMLElement, b: HTMLElement): boolean =>
    (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

const fieldKeys = (): (string | null)[] =>
    Array.from(document.querySelectorAll("[data-node-field]")).map(element =>
        element.getAttribute("data-node-field")
    );

const described = async (): Promise<void> => {
    await screen.findByText("Default 10, up to 100");
};

describe("CmsEntryListForm", () => {
    it("shows Model, the Filter section, Sort by, Order and Limit once described", async () => {
        setup();
        await described();

        expect(isBefore(combobox(/Model/), screen.getByText("Filter"))).toBe(true);
        expect(screen.getByText("Filter")).toBeTruthy();
        expect(screen.getByText("Entries matching")).toBeTruthy();
        expect(screen.getByText("of these conditions")).toBeTruthy();
        expect(screen.getByText("Only fields the API can filter by are listed.")).toBeTruthy();
        expect(screen.getByText("Order and size")).toBeTruthy();
        expect(radio("Conditions").getAttribute("aria-checked")).toBe("true");
        expect(combobox(/Sort by/).textContent).toContain("First published on");
        expect(combobox(/Order/).textContent).toContain("Newest first");
        expect(limitInput().value).toBe("10");
    });

    it("shows only Model until a model is picked", async () => {
        setup({ data: { sort: ["firstPublishedOn_DESC"], limit: 10 } });

        await waitFor(() => expect(combobox(/Model/).disabled).toBe(false));
        expect(screen.queryByText("Filter")).toBeNull();
        expect(screen.queryByRole("spinbutton", { name: "Limit" })).toBeNull();
    });

    it("words Order by the sort field's type", async () => {
        const { onChange } = setup();
        await described();
        expect(combobox(/Order/).textContent).toContain("Newest first");

        await pick(/Sort by/, "Title");
        expect(onChange).toHaveBeenLastCalledWith({ ...STORED, sort: ["title_DESC"] });
        await waitFor(() => expect(combobox(/Order/).textContent).toContain("Z to A"));

        await pick(/Order/, "A to Z");
        expect(onChange).toHaveBeenLastCalledWith({ ...STORED, sort: ["title_ASC"] });

        await pick(/Sort by/, "Category");
        await waitFor(() => expect(combobox(/Order/).textContent).toContain("A to Z"));

        await pick(/Sort by/, "Price");
        await waitFor(() => expect(combobox(/Order/).textContent).toContain("Smallest first"));
        await pick(/Order/, "Largest first");
        expect(onChange).toHaveBeenLastCalledWith({ ...STORED, sort: ["price_DESC"] });

        await pick(/Sort by/, "Publish date");
        await waitFor(() => expect(combobox(/Order/).textContent).toContain("Newest first"));
        await pick(/Order/, "Oldest first");
        expect(onChange).toHaveBeenLastCalledWith({ ...STORED, sort: ["publishDate_ASC"] });
    });

    it("resets where and sort when the model changes in the lead form", async () => {
        const { onChange, describe } = setup({
            data: { ...STORED, where: { title_contains: "a" }, sort: ["title_ASC"] }
        });
        await described();
        expect(screen.getByDisplayValue("a")).toBeTruthy();

        await pick(/Model/, "Product");

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenLastCalledWith({
            modelId: "product",
            sort: ["firstPublishedOn_DESC"],
            limit: 10
        });
        await waitFor(() =>
            expect(describe).toHaveBeenLastCalledWith("cmsEntryList", { modelId: "product" })
        );
        await described();
        expect(screen.queryByDisplayValue("a")).toBeNull();
        expect(screen.getByText("Filter")).toBeTruthy();
        expect(combobox(/Sort by/).textContent).toContain("First published on");
    });

    it("shows the not-found model's text as an Alert where Filter would be", async () => {
        setup({
            describe: Result.fail(
                new DomainError({ message: "Gone.", code: "NavigationMenusCms/Model/NotFound" })
            )
        });

        const text = await screen.findByText("This model can't be used in menus.");
        expect(text.closest("[role='alert']")).not.toBeNull();
        expect(screen.queryByText("Filter")).toBeNull();
        expect(isBefore(combobox(/Model/), text)).toBe(true);
    });

    it("writes any of the conditions", async () => {
        const { onChange } = setup({ data: { ...STORED, where: { title_contains: "a" } } });
        await described();

        await pick(/^$/, "any");

        expect(onChange).toHaveBeenLastCalledWith({
            ...STORED,
            where: { OR: [{ title_contains: "a" }] }
        });
    });

    it("opens a where it cannot show as rows in Raw with Conditions disabled", async () => {
        const where = { AND: [{ OR: [{ title: "a" }, { title: "b" }] }, { title_not: "c" }] };
        setup({ data: { ...STORED, where } });

        const rawElement = await screen.findByRole("textbox", {
            name: "Raw filter (JSON)"
        });
        const raw = rawElement as HTMLTextAreaElement;
        expect(JSON.parse(raw.value)).toEqual(where);
        expect(radio("Conditions").disabled).toBe(true);
        expect(screen.queryByText("Entries matching")).toBeNull();
    });

    it("marks where, sort and limit for the focus after a rejected save, in rows and raw modes", async () => {
        setup();
        await described();

        expect(fieldKeys()).toEqual(["modelId", "where", "sort", "limit"]);

        fireEvent.click(radio("Raw"));

        expect(await screen.findByRole("textbox", { name: "Raw filter (JSON)" })).toBeTruthy();
        expect(fieldKeys()).toEqual(["modelId", "where", "sort", "limit"]);
    });

    it("marks only the model field before a model is picked", async () => {
        setup({ data: { sort: ["firstPublishedOn_DESC"], limit: 10 } });

        await waitFor(() => expect(combobox(/Model/).disabled).toBe(false));
        expect(fieldKeys()).toEqual(["modelId"]);
    });

    it("shows the folder condition with its note and options", async () => {
        setup({ data: { ...STORED, where: { folderId: "company" } } });
        await described();

        expect(
            screen.getByText("This folder only. Entries in its subfolders are not included.")
        ).toBeTruthy();
        expect(screen.getAllByText("Company").length).toBeGreaterThan(0);
    });

    it("shows a stored folder condition without the not available text while the folders load", async () => {
        const answer = deferred<FoldersResult>();
        setup({
            data: { ...STORED, where: { folderId: "company" } },
            folders: () => answer.promise
        });
        await waitFor(() => expect(combobox(/Model/).disabled).toBe(false));
        await act(async () => undefined);

        expect(screen.queryByText("company (not available)")).toBeNull();

        await act(async () => answer.resolve(Result.ok(FOLDERS)));
        await described();
        expect(screen.getAllByText("Company").length).toBeGreaterThan(0);
        expect(screen.queryByText("company (not available)")).toBeNull();
    });

    it("shows the errors on a row, Sort and Limit with the bridge wording", async () => {
        setup({
            data: {
                ...STORED,
                where: { AND: [{ body_startsWith: "x" }, { title: "a" }] },
                sort: ["body_ASC"],
                limit: 250
            },
            errors: { "where.AND.1.title": "Bad title." }
        });

        expect(
            await screen.findByText('The condition "Body starts with" is no longer allowed.')
        ).toBeTruthy();
        expect(screen.getByText("Bad title.")).toBeTruthy();
        expect(
            screen.getByText("This order is no longer available. Pick another order.")
        ).toBeTruthy();
        expect(
            screen.getByText("Use 100 or less. The maximum changed after this rule was saved.")
        ).toBeTruthy();
    });

    it("writes the limit", async () => {
        const { onChange } = setup();
        await described();

        fireEvent.change(limitInput(), { target: { value: "25" } });
        expect(onChange).toHaveBeenLastCalledWith({ ...STORED, limit: 25 });

        fireEvent.change(limitInput(), { target: { value: "" } });
        expect(onChange).toHaveBeenLastCalledWith({
            modelId: "article",
            sort: ["firstPublishedOn_DESC"]
        });
    });

    it("disables every control when read-only", async () => {
        setup({ data: { ...STORED, where: { title_contains: "a" } }, readOnly: true });
        await described();

        expect(radio("Conditions").disabled).toBe(true);
        expect(radio("Raw").disabled).toBe(true);
        expect(limitInput().disabled).toBe(true);
        const addCondition = screen.getByRole("button", {
            name: "Add condition"
        }) as HTMLButtonElement;
        expect(addCondition.disabled).toBe(true);
        const removeCondition = screen.getByRole("button", {
            name: "Remove condition"
        }) as HTMLButtonElement;
        expect(removeCondition.disabled).toBe(true);
        await waitFor(() => expect(screen.getAllByRole("combobox").length).toBeGreaterThan(4));
        for (const item of screen.getAllByRole("combobox")) {
            const trigger = item as HTMLButtonElement;
            expect(trigger.disabled).toBe(true);
        }
    });
});
