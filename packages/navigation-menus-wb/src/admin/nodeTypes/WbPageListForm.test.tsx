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
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { DiContainerProvider } from "@webiny/app";
// Keep after `@webiny/app` (see WbPageForm.test.tsx).
import { AdminUiProvider } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { ListFolderOptionsUseCase } from "@webiny/navigation-menus/admin/features/ListFolderOptions/abstractions/index.js";
import type { FolderOption } from "@webiny/navigation-menus/admin/domain/FolderOption.js";
import { WbPageListFormPresenterFeature } from "~/admin/presentation/WbPageListForm/feature.js";
import { WbPageListForm } from "./WbPageListForm.js";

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
}

interface IHarnessProps {
    initial: Record<string, unknown>;
    errors: Record<string, string>;
    readOnly: boolean;
    onChange: (data: Record<string, unknown>) => void;
}

const DESCRIPTION = {
    fields: [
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
    ],
    maxLimit: 100
};

const FOLDERS: FolderOption[] = [{ id: "company", label: "Company" }];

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

/** Feeds every change back as the next props, as the editor does. */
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
        node: { id: "n1", type: "wbPageList", data, extensions: {}, children: [] },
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
    return <WbPageListForm {...formProps} />;
};

const setup = (options: ISetupOptions = {}): ISetup => {
    const container = new Container();
    container.registerInstance(DescribeNodeTypeUseCase, {
        execute: async () => options.describe ?? Result.ok(DESCRIPTION)
    } as unknown as DescribeNodeTypeUseCase.Interface);
    const folders = async (): Promise<FoldersResult> => Result.ok(FOLDERS);
    container.registerInstance(ListFolderOptionsUseCase, {
        execute: options.folders ?? folders
    } as unknown as ListFolderOptionsUseCase.Interface);
    WbPageListFormPresenterFeature.register(container);
    const onChange = vi.fn();
    render(
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <Harness
                    initial={options.data ?? { sort: ["publishedOn_DESC"], limit: 10 }}
                    errors={options.errors ?? {}}
                    readOnly={options.readOnly ?? false}
                    onChange={onChange}
                />
            </DiContainerProvider>
        </AdminUiProvider>
    );
    return { onChange };
};

const radio = (name: string): HTMLButtonElement => {
    return screen.getByRole<HTMLButtonElement>("radio", { name });
};

const limitInput = (): HTMLInputElement => {
    return screen.getByRole<HTMLInputElement>("spinbutton", { name: "Limit" });
};

const fieldKeys = (): (string | null)[] =>
    Array.from(document.querySelectorAll("[data-node-field]")).map(element =>
        element.getAttribute("data-node-field")
    );

describe("WbPageListForm", () => {
    it("shows Folder, Conditions, Order and Limit with the described maximum", async () => {
        setup();
        await screen.findByText("Default 10, up to 100");

        expect(screen.getByText("Folder")).toBeTruthy();
        expect(
            screen.getByText(
                "Only pages directly in this folder. Pages in its subfolders are not included."
            )
        ).toBeTruthy();
        expect(screen.getByText("Pages matching all of these")).toBeTruthy();
        expect(screen.getByText("By first published date")).toBeTruthy();
        expect(radio("Newest first").getAttribute("aria-checked")).toBe("true");
        expect(limitInput().value).toBe("10");
    });

    it("writes the order and the limit", async () => {
        const { onChange } = setup();
        await screen.findByText("Default 10, up to 100");

        fireEvent.click(radio("Oldest first"));
        expect(onChange).toHaveBeenLastCalledWith({ sort: ["publishedOn_ASC"], limit: 10 });

        fireEvent.change(limitInput(), { target: { value: "25" } });
        expect(onChange).toHaveBeenLastCalledWith({ sort: ["publishedOn_ASC"], limit: 25 });

        fireEvent.change(limitInput(), { target: { value: "" } });
        expect(onChange).toHaveBeenLastCalledWith({ sort: ["publishedOn_ASC"] });
    });

    it("shows a stored root folder as Home", async () => {
        setup({ data: { where: { folderId: "root" } } });
        await screen.findByText("Default 10, up to 100");

        expect(screen.getAllByText("Home").length).toBeGreaterThan(0);
        expect(screen.queryByText("root (not available)")).toBeNull();
    });

    it("lists All folders, Home, then the folders, and stores root for Home", async () => {
        const { onChange } = setup();
        await screen.findByText("Default 10, up to 100");

        const select = screen.getAllByRole("combobox")[0];
        fireEvent.keyDown(select, { key: "ArrowDown" });
        const labels = (await screen.findAllByRole("option")).map(option => option.textContent);
        expect(labels).toEqual(["All folders", "Home", "Company"]);

        fireEvent.click(screen.getByRole("option", { name: "Home" }));
        expect(onChange).toHaveBeenLastCalledWith({
            where: { folderId: "root" },
            sort: ["publishedOn_DESC"],
            limit: 10
        });
    });

    it("shows a stored folder without the not available text while the folders load", async () => {
        const answer = deferred<FoldersResult>();
        setup({ data: { where: { folderId: "company" } }, folders: () => answer.promise });
        await screen.findByText("Default 10, up to 100");

        expect(screen.queryByText("company (not available)")).toBeNull();

        answer.resolve(Result.ok(FOLDERS));
        expect((await screen.findAllByText("Company")).length).toBeGreaterThan(0);
        expect(screen.queryByText("company (not available)")).toBeNull();
    });

    it("opens a stored OR in Raw with the JSON and Conditions disabled", async () => {
        const where = { OR: [{ title_contains: "a" }, { path: "/b" }] };
        setup({ data: { where } });

        const raw = await screen.findByRole<HTMLTextAreaElement>("textbox", {
            name: "Raw filter (JSON)"
        });
        expect(JSON.parse(raw.value)).toEqual(where);
        expect(radio("Conditions").disabled).toBe(true);
        expect(screen.queryByText("Folder")).toBeNull();
    });

    it("switches to Raw with the folder entry in the JSON", async () => {
        setup({ data: { where: { folderId: "company" } } });
        await screen.findByText("Default 10, up to 100");

        fireEvent.click(radio("Raw"));

        const raw = screen.getByRole<HTMLTextAreaElement>("textbox", {
            name: "Raw filter (JSON)"
        });
        expect(JSON.parse(raw.value)).toEqual({ folderId: "company" });
    });

    it("shows a failed describe's text", async () => {
        setup({ describe: Result.fail(new DomainError({ message: "No access." })) });

        expect(await screen.findByText("No access.")).toBeTruthy();
    });

    it("marks where, sort and limit for the focus after a rejected save, in rows and raw modes", async () => {
        setup();
        await screen.findByText("Default 10, up to 100");

        expect(fieldKeys()).toEqual(["where", "sort", "limit"]);

        fireEvent.click(radio("Raw"));

        expect(await screen.findByRole("textbox", { name: "Raw filter (JSON)" })).toBeTruthy();
        expect(fieldKeys()).toEqual(["where", "sort", "limit"]);
    });

    it("shows the errors on Folder, a row, Order and Limit with the bridge wording", async () => {
        setup({
            data: {
                where: { AND: [{ title_startsWith: "Team" }, { folderId: "company" }] },
                sort: ["publishedOn_DESC"],
                limit: 250
            },
            errors: { "where.AND.1.folderId": "Bad folder.", "sort.0": "Bad sort." }
        });

        expect(
            await screen.findByText('The condition "Title starts with" is no longer allowed.')
        ).toBeTruthy();
        expect(screen.getByText("Bad folder.")).toBeTruthy();
        expect(screen.getByText("Bad sort.")).toBeTruthy();
        expect(
            screen.getByText("Use 100 or less. The maximum changed after this rule was saved.")
        ).toBeTruthy();
    });

    it("disables every control when read-only", async () => {
        setup({ data: { where: { title_contains: "a" } }, readOnly: true });
        await screen.findByText("Default 10, up to 100");

        expect(radio("Conditions").disabled).toBe(true);
        expect(radio("Raw").disabled).toBe(true);
        expect(radio("Newest first").disabled).toBe(true);
        expect(radio("Oldest first").disabled).toBe(true);
        expect(limitInput().disabled).toBe(true);
        const addCondition = screen.getByRole<HTMLButtonElement>("button", {
            name: "Add condition"
        });
        expect(addCondition.disabled).toBe(true);
        const removeCondition = screen.getByRole<HTMLButtonElement>("button", {
            name: "Remove condition"
        });
        expect(removeCondition.disabled).toBe(true);
        for (const combobox of screen.getAllByRole<HTMLButtonElement>("combobox")) {
            expect(combobox.disabled).toBe(true);
        }
        await waitFor(() => expect(screen.getAllByRole("combobox").length).toBeGreaterThan(1));
    });
});
