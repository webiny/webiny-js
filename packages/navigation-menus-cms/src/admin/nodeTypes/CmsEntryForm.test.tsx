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
/*
 * Keep after `@webiny/app`: imported earlier, the runner resolved it to admin-ui's `dist` while the
 * form's controls came from `src`, so the controls found no provider.
 */
import { AdminUiProvider } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";
import { SearchEntriesUseCase } from "~/admin/features/SearchEntries/abstractions/index.js";
import { GetEntriesByIdsUseCase } from "~/admin/features/GetEntriesByIds/abstractions/index.js";
import { ModelOptionsPresenterFeature } from "~/admin/presentation/ModelOptions/feature.js";
import { CmsEntryFormPresenterFeature } from "~/admin/presentation/CmsEntryForm/feature.js";
import { CmsEntryForm } from "./CmsEntryForm.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));

type EntriesResult = Result<CmsEntryOption[], DomainError>;

interface ISetupOptions {
    /** The models' describe fails with this message. */
    describeError?: string;
    data?: Record<string, unknown>;
    errors?: Record<string, string>;
    readOnly?: boolean;
    read?: EntriesResult;
    /** The read-back never answers. */
    readPending?: boolean;
    search?: EntriesResult;
}

interface ISetup {
    onChange: ReturnType<typeof vi.fn>;
    onTargetTitle: ReturnType<typeof vi.fn>;
    search: ReturnType<typeof vi.fn>;
    read: ReturnType<typeof vi.fn>;
}

interface IHarnessProps {
    initial: Record<string, unknown>;
    errors: Record<string, string>;
    readOnly: boolean;
    onChange: NodeDataFormProps["onChange"];
    onTargetTitle: (title: string | null) => void;
}

const MODELS = {
    models: [
        { modelId: "article", name: "Article" },
        { modelId: "product", name: "Product" }
    ]
};

/** Published, with a newer draft whose title differs. */
const ABOUT: CmsEntryOption = {
    entryId: "about",
    title: "About (draft)",
    published: true,
    publishedTitle: "About"
};

const CONTACT: CmsEntryOption = {
    entryId: "contact",
    title: "Contact",
    published: false,
    publishedTitle: null
};

const STORED = { modelId: "article", entryId: "about" };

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
        (...args: Parameters<NodeDataFormProps["onChange"]>) => {
            setData(args[0]);
            report(...args);
        },
        [report]
    );
    const formProps: NodeDataFormProps = {
        node: { id: "n1", type: "cmsEntry", data, extensions: {}, children: [] },
        data,
        onChange,
        errors: props.errors,
        readOnly: props.readOnly,
        language: null,
        onTargetTitle: props.onTargetTitle,
        languageLabel: (code: string | null) => code ?? "Any language",
        onKeep: () => undefined,
        kept: null,
        showUnfinished: false,
        saveAttempt: 0
    };
    return <CmsEntryForm {...formProps} />;
};

const setup = (options: ISetupOptions = {}): ISetup => {
    const search = vi.fn(async () => options.search ?? Result.ok([ABOUT, CONTACT]));
    const read = vi.fn(async (): Promise<EntriesResult> => {
        if (options.readPending) {
            return new Promise<EntriesResult>(() => undefined);
        }
        return options.read ?? Result.ok([ABOUT]);
    });
    const container = new Container();
    container.registerInstance(DescribeNodeTypeUseCase, {
        execute: async () => {
            if (options.describeError) {
                return Result.fail(new DomainError({ message: options.describeError }));
            }
            return Result.ok(MODELS);
        }
    } as unknown as DescribeNodeTypeUseCase.Interface);
    container.registerInstance(SearchEntriesUseCase, {
        execute: search
    } as unknown as SearchEntriesUseCase.Interface);
    container.registerInstance(GetEntriesByIdsUseCase, {
        execute: read
    } as unknown as GetEntriesByIdsUseCase.Interface);
    ModelOptionsPresenterFeature.register(container);
    CmsEntryFormPresenterFeature.register(container);
    const onChange = vi.fn();
    const onTargetTitle = vi.fn();
    render(
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <Harness
                    initial={options.data ?? {}}
                    errors={options.errors ?? {}}
                    readOnly={options.readOnly ?? false}
                    onChange={onChange}
                    onTargetTitle={onTargetTitle}
                />
            </DiContainerProvider>
        </AdminUiProvider>
    );
    return { onChange, onTargetTitle, search, read };
};

const modelSelect = (): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>("combobox", { name: /Model/ });

const entryInput = (): HTMLInputElement => {
    const input = screen.getAllByRole("combobox").find(element => element.tagName === "INPUT") as
        | HTMLInputElement
        | undefined;
    if (!input) {
        throw new Error("No entry input.");
    }
    return input;
};

/** The status shows as an admin-ui Tag: success-light "Published", neutral-muted "Draft". */
const statusTagClass = (text: string): string => {
    return screen.getByText(text).parentElement?.className ?? "";
};

const typeSearch = (text: string): void => {
    const input = entryInput();
    fireEvent.keyDown(input, { key: "a" });
    fireEvent.change(input, { target: { value: text } });
};

const pickModel = async (label: string): Promise<void> => {
    await waitFor(() => expect(modelSelect().disabled).toBe(false));
    act(() => {
        fireEvent.keyDown(modelSelect(), { key: "Enter" });
    });
    const option = await screen.findByRole("option", { name: label });
    act(() => {
        fireEvent.keyDown(option, { key: "Enter" });
    });
};

describe("CmsEntryForm", () => {
    it("reads the stored entry back, shows its title and status and reports its published title", async () => {
        const { read, onTargetTitle } = setup({ data: STORED });

        await waitFor(() => expect(entryInput().value).toBe("About (draft)"));
        expect(read).toHaveBeenCalledTimes(1);
        expect(read).toHaveBeenCalledWith("article", ["about"]);
        expect(statusTagClass("Published")).toContain("bg-success-subtle");
        expect(onTargetTitle).toHaveBeenLastCalledWith("About");
    });

    it("keeps only the model when the entry field is cleared", async () => {
        const { onChange } = setup({ data: STORED });
        await waitFor(() => expect(entryInput().value).toBe("About (draft)"));

        const reset = screen.getByText("Reset").closest("button");
        if (!reset) {
            throw new Error("No reset button.");
        }
        fireEvent.click(reset);

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith({ modelId: "article" }, null);
    });

    it("reports no title when no entry is stored", async () => {
        const { read, onTargetTitle } = setup({ data: { modelId: "article" } });

        await waitFor(() => expect(onTargetTitle).toHaveBeenCalledWith(null));
        expect(read).not.toHaveBeenCalled();
    });

    it("keeps the entry field disabled until a model is picked", async () => {
        setup();

        await waitFor(() => expect(modelSelect().disabled).toBe(false));
        expect(entryInput().disabled).toBe(true);
    });

    it("shows an entry the read does not return as missing and keeps the stored ids", async () => {
        const { onChange, onTargetTitle } = setup({
            data: { modelId: "article", entryId: "gone" },
            read: Result.ok([])
        });

        expect(
            await screen.findByText("This entry no longer exists or you can't open it.")
        ).toBeTruthy();
        expect(entryInput().value).toBe("gone");
        expect(onTargetTitle).toHaveBeenCalledWith(null);
        expect(onChange).not.toHaveBeenCalled();
    });

    it("shows a failed read", async () => {
        const { onTargetTitle } = setup({
            data: STORED,
            read: Result.fail(new DomainError({ message: "Down." }))
        });

        expect(await screen.findByText("The entry could not be loaded.")).toBeTruthy();
        expect(onTargetTitle).toHaveBeenCalledWith(null);
    });

    it("shows the entryId error", async () => {
        setup({ data: { modelId: "article" }, errors: { entryId: "Pick an entry." } });

        expect(await screen.findByText("Pick an entry.")).toBeTruthy();
    });

    it("marks the model select and the entry field for the focus after a rejected save", async () => {
        setup({ data: { modelId: "article" }, errors: { entryId: "Pick an entry." } });
        await screen.findByText("Pick an entry.");

        const model = modelSelect().closest("[data-node-field]");
        const entry = entryInput().closest("[data-node-field]");
        expect(model?.getAttribute("data-node-field")).toBe("modelId");
        expect(model?.querySelector("input,textarea,[role=combobox]")).toBe(modelSelect());
        expect(entry?.getAttribute("data-node-field")).toBe("entryId");
        expect(entry?.querySelector("input,textarea,[role=combobox]")).toBe(entryInput());
    });

    it("shows the modelId error", async () => {
        setup({ errors: { modelId: "Pick a model." } });

        expect(await screen.findByText("Pick a model.")).toBeTruthy();
    });

    it("searches the model, shows each entry's status, and stores the picked entry", async () => {
        const { search, onChange, onTargetTitle } = setup({ data: { modelId: "article" } });

        typeSearch("con");
        await waitFor(() => expect(search).toHaveBeenCalledWith("article", "con"));
        expect(await screen.findByText("Contact")).toBeTruthy();
        expect(statusTagClass("Published")).toContain("bg-success-subtle");
        expect(statusTagClass("Draft")).toContain("bg-neutral-muted");

        fireEvent.click(screen.getByText("Contact"));

        expect(onChange).toHaveBeenLastCalledWith(
            { modelId: "article", entryId: "contact" },
            "Contact"
        );
        expect(onTargetTitle).toHaveBeenLastCalledWith("Contact");
        expect(search).toHaveBeenCalledTimes(1);
    });

    it("clears the entry when the model changes", async () => {
        const { onChange, onTargetTitle } = setup({ data: STORED });
        await waitFor(() => expect(entryInput().value).toBe("About (draft)"));

        await pickModel("Product");

        expect(onChange).toHaveBeenLastCalledWith({ modelId: "product" });
        expect(onTargetTitle).toHaveBeenLastCalledWith(null);
        await waitFor(() => expect(entryInput().value).toBe(""));
    });

    it("shows the message of a failed search while an entry is stored", async () => {
        const { search } = setup({
            data: STORED,
            search: Result.fail(new DomainError({ message: "Not authorized!" }))
        });
        await waitFor(() => expect(entryInput().value).toBe("About (draft)"));

        typeSearch("con");
        await waitFor(() => expect(search).toHaveBeenCalled());

        expect(await screen.findByText("Not authorized!")).toBeTruthy();
        expect(screen.queryByRole("option", { name: /About/ })).toBeNull();
    });

    it("shows no entries for a search without matches while an entry is stored", async () => {
        const { search } = setup({ data: STORED, search: Result.ok([]) });
        await waitFor(() => expect(entryInput().value).toBe("About (draft)"));

        typeSearch("xyz");
        await waitFor(() => expect(search).toHaveBeenCalledWith("article", "xyz"));

        expect(await screen.findByText("No entries found.")).toBeTruthy();
        expect(screen.queryByRole("option", { name: /About/ })).toBeNull();
    });

    it("shows the loading placeholder and the stored id while the stored entry is read", async () => {
        setup({ data: STORED, readPending: true });

        await waitFor(() => expect(entryInput().placeholder).toBe("Loading…"));
        expect(entryInput().value).toBe("about");
    });

    it("shows a card when the model no longer exists and clears the model on Change", async () => {
        const { onChange } = setup({ data: { modelId: "gone", entryId: "about" } });

        expect(await screen.findByText("The model of this entry no longer exists.")).toBeTruthy();
        expect(screen.queryByText("gone (not available)")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Change" }));

        expect(onChange).toHaveBeenLastCalledWith({});
        await waitFor(() => expect(modelSelect().disabled).toBe(false));
        expect(screen.queryByText("The model of this entry no longer exists.")).toBeNull();
        expect(entryInput().disabled).toBe(true);
    });

    it("shows the describe error, no card and keeps the stored model when the models fail", async () => {
        const { onChange } = setup({ data: STORED, describeError: "No access." });

        expect(await screen.findByText("No access.")).toBeTruthy();
        expect(screen.queryByText("The model of this entry no longer exists.")).toBeNull();
        expect(screen.queryByRole("button", { name: "Change" })).toBeNull();
        expect(onChange).not.toHaveBeenCalled();
    });

    it("shows no card for a listed model or for no model", async () => {
        setup({ data: STORED });
        await waitFor(() => expect(entryInput().value).toBe("About (draft)"));

        expect(screen.queryByText("The model of this entry no longer exists.")).toBeNull();
    });

    it("is disabled when read-only", async () => {
        setup({ data: STORED, readOnly: true });

        await waitFor(() => expect(entryInput().value).toBe("About (draft)"));
        expect(entryInput().disabled).toBe(true);
        expect(modelSelect().disabled).toBe(true);
    });
});
