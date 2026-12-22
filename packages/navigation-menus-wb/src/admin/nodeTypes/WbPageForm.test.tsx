// @vitest-environment jsdom
import React from "react";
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
/*
 * Keep after `@webiny/app`: imported earlier, the runner resolved it to admin-ui's `dist` while the
 * form's controls came from `src`, so the controls found no provider.
 */
import { AdminUiProvider } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { SearchPagesUseCase } from "~/admin/features/SearchPages/abstractions/index.js";
import { GetPagesByEntryIdsUseCase } from "~/admin/features/GetPagesByEntryIds/abstractions/index.js";
import { WbPageFormPresenterFeature } from "~/admin/presentation/WbPageForm/feature.js";
import { WbPageForm } from "./WbPageForm.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));

type PagesResult = Result<WbPageOption[], DomainError>;

interface ISetupOptions {
    data?: Record<string, unknown>;
    errors?: Record<string, string>;
    readOnly?: boolean;
    /** The menu language; "en" by default. */
    language?: string | null;
    read?: PagesResult;
    /** The read-back never answers. */
    readPending?: boolean;
    search?: PagesResult;
}

interface ISetup {
    onChange: ReturnType<typeof vi.fn>;
    onTargetTitle: ReturnType<typeof vi.fn>;
    search: ReturnType<typeof vi.fn>;
    read: ReturnType<typeof vi.fn>;
}

const ABOUT: WbPageOption = {
    entryId: "about",
    rootEntryId: "about",
    title: "About",
    path: "/de/about",
    language: "de",
    isDraft: true,
    languageMismatch: true
};

const CONTACT: WbPageOption = {
    entryId: "contact",
    rootEntryId: "root-contact",
    title: "Contact",
    path: "/contact",
    language: null,
    isDraft: false,
    languageMismatch: false
};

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

const setup = (options: ISetupOptions = {}): ISetup => {
    const search = vi.fn(async () => options.search ?? Result.ok([ABOUT, CONTACT]));
    const read = vi.fn(async (): Promise<PagesResult> => {
        if (options.readPending) {
            return new Promise<PagesResult>(() => undefined);
        }
        return options.read ?? Result.ok([ABOUT]);
    });
    const container = new Container();
    container.registerInstance(SearchPagesUseCase, {
        execute: search
    } as unknown as SearchPagesUseCase.Interface);
    container.registerInstance(GetPagesByEntryIdsUseCase, {
        execute: read
    } as unknown as GetPagesByEntryIdsUseCase.Interface);
    WbPageFormPresenterFeature.register(container);
    const onChange = vi.fn();
    const onTargetTitle = vi.fn();
    const props: NodeDataFormProps = {
        node: { id: "n1", type: "wbPage", data: {}, extensions: {}, children: [] },
        data: options.data ?? {},
        onChange,
        errors: options.errors ?? {},
        readOnly: options.readOnly ?? false,
        language: options.language === undefined ? "en" : options.language,
        onTargetTitle,
        languageLabel: code => (code === "de" ? "Deutsch" : (code ?? "Any language")),
        onKeep: () => undefined,
        kept: null,
        showUnfinished: false,
        saveAttempt: 0
    };
    render(
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <WbPageForm {...props} />
            </DiContainerProvider>
        </AdminUiProvider>
    );
    return { onChange, onTargetTitle, search, read };
};

const pageInput = (): HTMLInputElement => screen.getByRole<HTMLInputElement>("combobox");

const typeSearch = (text: string): void => {
    const input = pageInput();
    fireEvent.keyDown(input, { key: "a" });
    fireEvent.change(input, { target: { value: text } });
};

describe("WbPageForm", () => {
    it("reads the stored page back in the menu language and shows its title, path and tags", async () => {
        const { read, onTargetTitle } = setup({
            data: { entryId: "about", rootEntryId: "about" }
        });

        await waitFor(() => expect(pageInput().value).toBe("About"));
        expect(read).toHaveBeenCalledTimes(1);
        expect(read).toHaveBeenCalledWith(["about"], "en");
        expect(screen.getByText("/de/about · Deutsch")).toBeTruthy();
        expect(screen.getByText("Draft")).toBeTruthy();
        expect(screen.getByText("Deutsch")).toBeTruthy();
        expect(onTargetTitle).toHaveBeenCalledWith("About");
    });

    it("shows no tags for a published page in the menu language", async () => {
        setup({
            data: { entryId: "contact", rootEntryId: "root-contact" },
            read: Result.ok([CONTACT])
        });

        await waitFor(() => expect(pageInput().value).toBe("Contact"));
        expect(screen.queryByText("Draft")).toBeNull();
        expect(screen.queryByText("Published")).toBeNull();
    });

    it("reads without a language when the menu has none", async () => {
        const { read } = setup({
            data: { entryId: "about", rootEntryId: "about" },
            language: null
        });

        await waitFor(() => expect(read).toHaveBeenCalledWith(["about"], null));
    });

    it("stores nothing when the page field is cleared", async () => {
        const { onChange } = setup({ data: { entryId: "about", rootEntryId: "about" } });
        await waitFor(() => expect(pageInput().value).toBe("About"));

        const reset = screen.getByText("Reset").closest("button");
        if (!reset) {
            throw new Error("No reset button.");
        }
        fireEvent.click(reset);

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith({}, null);
    });

    it("reports no title when no page is stored", async () => {
        const { read, onTargetTitle } = setup();

        await waitFor(() => expect(onTargetTitle).toHaveBeenCalledWith(null));
        expect(read).not.toHaveBeenCalled();
    });

    it("shows a page the read does not return as missing and keeps the stored id", async () => {
        const { onChange, onTargetTitle } = setup({
            data: { entryId: "gone", rootEntryId: "gone" },
            read: Result.ok([])
        });

        expect(
            await screen.findByText("This page no longer exists or you can't open it.")
        ).toBeTruthy();
        expect(pageInput().value).toBe("gone");
        expect(onTargetTitle).toHaveBeenCalledWith(null);
        expect(onChange).not.toHaveBeenCalled();
    });

    it("shows a failed read", async () => {
        const { onTargetTitle } = setup({
            data: { entryId: "about", rootEntryId: "about" },
            read: Result.fail(new DomainError({ message: "Down." }))
        });

        expect(await screen.findByText("The page could not be loaded.")).toBeTruthy();
        expect(onTargetTitle).toHaveBeenCalledWith(null);
    });

    it("shows the entryId error", async () => {
        setup({ errors: { entryId: "Pick a page." } });

        expect(await screen.findByText("Pick a page.")).toBeTruthy();
    });

    it("marks the page field as entryId for the focus after a rejected save", async () => {
        setup({ errors: { entryId: "Pick a page." } });
        await screen.findByText("Pick a page.");

        const wrapper = pageInput().closest("[data-node-field]");
        expect(wrapper?.getAttribute("data-node-field")).toBe("entryId");
        expect(wrapper?.querySelector("input,textarea,[role=combobox]")).toBe(pageInput());
    });

    it("searches in the menu language, shows each page's description and tags, and stores the picked page", async () => {
        const { search, onChange, onTargetTitle } = setup();

        typeSearch("con");
        await waitFor(() => expect(search).toHaveBeenCalledWith("con", "en"));
        expect(await screen.findByText("/contact")).toBeTruthy();
        expect(screen.getByText("/de/about · Deutsch")).toBeTruthy();
        expect(screen.getByText("Draft")).toBeTruthy();
        expect(screen.getByText("Deutsch")).toBeTruthy();
        expect(screen.queryByText("Published")).toBeNull();

        fireEvent.click(screen.getByText("Contact"));

        expect(onChange).toHaveBeenCalledWith(
            { entryId: "contact", rootEntryId: "root-contact" },
            "Contact"
        );
        expect(onTargetTitle).toHaveBeenLastCalledWith("Contact");
        expect(search).toHaveBeenCalledTimes(1);
    });

    it("shows the message of a failed search", async () => {
        const { search } = setup({
            search: Result.fail(new DomainError({ message: "Not authorized!" }))
        });

        typeSearch("con");
        await waitFor(() => expect(search).toHaveBeenCalled());

        expect(await screen.findByText("Not authorized!")).toBeTruthy();
    });

    it("shows the message of a failed search while a page is stored", async () => {
        const { search } = setup({
            data: { entryId: "about", rootEntryId: "about" },
            search: Result.fail(new DomainError({ message: "Not authorized!" }))
        });
        await waitFor(() => expect(pageInput().value).toBe("About"));

        typeSearch("con");
        await waitFor(() => expect(search).toHaveBeenCalled());

        expect(await screen.findByText("Not authorized!")).toBeTruthy();
        expect(screen.queryByRole("option", { name: /About/ })).toBeNull();
    });

    it("shows no pages for a search without matches while a page is stored", async () => {
        const { search } = setup({
            data: { entryId: "about", rootEntryId: "about" },
            search: Result.ok([])
        });
        await waitFor(() => expect(pageInput().value).toBe("About"));

        typeSearch("xyz");
        await waitFor(() => expect(search).toHaveBeenCalledWith("xyz", "en"));

        expect(await screen.findByText("No pages found.")).toBeTruthy();
        expect(screen.queryByRole("option", { name: /About/ })).toBeNull();
    });

    it("shows the loading placeholder and the stored id while the stored page is read", async () => {
        setup({ data: { entryId: "about", rootEntryId: "about" }, readPending: true });

        await waitFor(() => expect(pageInput().placeholder).toBe("Loading…"));
        expect(pageInput().value).toBe("about");
    });

    it("replaces the stored id with the title once the page is read", async () => {
        setup({ data: { entryId: "about", rootEntryId: "about" } });

        await waitFor(() => expect(pageInput().value).toBe("About"));
        expect(pageInput().placeholder).not.toBe("Loading…");
    });

    it("is disabled when read-only", async () => {
        setup({ data: { entryId: "about", rootEntryId: "about" }, readOnly: true });

        await waitFor(() => expect(pageInput().value).toBe("About"));
        expect(pageInput().disabled).toBe(true);
    });
});
