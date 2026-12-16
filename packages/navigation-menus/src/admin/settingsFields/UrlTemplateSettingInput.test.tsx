// @vitest-environment jsdom
import React from "react";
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
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";
import { ListSettingPlaceholdersUseCase } from "~/admin/features/ListSettingPlaceholders/abstractions/index.js";
import { PreviewSettingUseCase } from "~/admin/features/PreviewSetting/abstractions/index.js";
import { UrlTemplateInputPresenterFeature } from "~/admin/presentation/UrlTemplateInput/feature.js";
import { UrlTemplateSettingInput } from "./UrlTemplateSettingInput.js";

vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error.svg", () => ({ ReactComponent: () => null }));

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
});

afterEach(() => {
    cleanup();
});

const EXTRA_PLACEHOLDERS: SettingPlaceholder[] = ["year", "month", "day", "id", "language"].map(
    key => ({
        key,
        label: key,
        kind: "field",
        uniquePerEntry: false,
        warning: null
    })
);

// Hidden too: an open modal menu hides the rest of the page from the accessibility tree.
const textbox = (): HTMLInputElement => screen.getByRole("textbox", { hidden: true });

const focusInput = async (): Promise<void> => {
    await act(async () => {
        textbox().focus();
    });
};

const blurInput = async (relatedTarget: Element | null): Promise<void> => {
    await act(async () => {
        fireEvent.focusOut(textbox(), { relatedTarget });
    });
};

const wait = async (ms: number): Promise<void> => {
    await act(async () => {
        await new Promise(resolve => setTimeout(resolve, ms));
    });
};

interface ISetupOptions {
    placeholders?: SettingPlaceholder[];
    previewUrl?: string;
}

const setup = (props: Partial<SettingInputProps> = {}, options: ISetupOptions = {}) => {
    const list = vi.fn(async () =>
        Result.ok(
            options.placeholders ?? [
                { key: "slug", label: "Slug", kind: "field", uniquePerEntry: true, warning: null },
                {
                    key: "title",
                    label: "Title",
                    kind: "field",
                    uniquePerEntry: false,
                    warning: { code: "w", message: "Titles can repeat." }
                },
                ...EXTRA_PLACEHOLDERS
            ]
        )
    );
    const preview = vi.fn(async () =>
        Result.ok({
            url: options.previewUrl ?? "https://a.b/blog",
            reason: null,
            placeholder: null,
            errors: [],
            warnings: [{ code: "w", message: "Careful." }]
        })
    );
    const container = new Container();
    container.registerInstance(ListSettingPlaceholdersUseCase, {
        execute: list
    } as unknown as ListSettingPlaceholdersUseCase.Interface);
    container.registerInstance(PreviewSettingUseCase, {
        execute: preview
    } as unknown as PreviewSettingUseCase.Interface);
    UrlTemplateInputPresenterFeature.register(container);
    const onChange = vi.fn();

    const element = (overrides: Partial<SettingInputProps>) => (
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <UrlTemplateSettingInput
                    settingKey={"cms.entryUrlTemplate"}
                    label={"Entry URL"}
                    description={null}
                    value={"/blog"}
                    error={null}
                    readOnly={false}
                    inherited={false}
                    note={null}
                    context={{ modelId: "article" }}
                    baseUrl={null}
                    onChange={onChange}
                    {...props}
                    {...overrides}
                />
            </DiContainerProvider>
        </AdminUiProvider>
    );
    const view = render(element({}));
    const rerender = (overrides: Partial<SettingInputProps>): void => {
        view.rerender(element(overrides));
    };
    return { list, preview, onChange, rerender };
};

/** The parent element, which the test expects to exist. */
const parentOf = (element: HTMLElement): HTMLElement => {
    const parent = element.parentElement;
    if (!parent) {
        throw new Error("The element has no parent.");
    }
    return parent;
};

describe("UrlTemplateSettingInput", () => {
    it("renders the value and makes no request on its own", async () => {
        const { list, preview } = setup();
        expect(textbox().value).toBe("/blog");
        await act(async () => undefined);
        expect(list).not.toHaveBeenCalled();
        expect(preview).not.toHaveBeenCalled();
    });

    it("has no Insert placeholder or Preview URL button and no row before focus", () => {
        setup();
        expect(screen.queryByRole("button", { name: "Insert placeholder" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Preview URL" })).toBeNull();
        expect(screen.queryByText("Insert")).toBeNull();
    });

    it("on focus shows Insert, the first five placeholders and All <n>", async () => {
        const { list } = setup();
        await focusInput();

        expect(list).toHaveBeenCalledTimes(1);
        expect(list).toHaveBeenCalledWith("cms.entryUrlTemplate", { modelId: "article" });
        expect(await screen.findByText("Insert")).toBeTruthy();
        for (const key of ["slug", "title", "year", "month", "day"]) {
            expect(screen.getByRole("button", { name: `{${key}}` })).toBeTruthy();
        }
        expect(screen.queryByRole("button", { name: "{id}" })).toBeNull();
        expect(screen.getByRole("button", { name: "All 7" })).toBeTruthy();
    });

    it("keeps the row when focus moves to a placeholder button and appends {name} on click", async () => {
        const { onChange } = setup();
        await focusInput();
        const button = await screen.findByRole("button", { name: "{slug}" });

        await blurInput(button);
        expect(screen.getByText("Insert")).toBeTruthy();
        await act(async () => {
            fireEvent.click(button);
        });
        expect(onChange).toHaveBeenCalledWith("/blog{slug}");
    });

    it("inserts a placeholder at the caret and puts the caret after it", async () => {
        const { onChange } = setup();
        await focusInput();
        const button = await screen.findByRole("button", { name: "{slug}" });
        await act(async () => {
            textbox().setSelectionRange(1, 1);
        });
        await act(async () => {
            fireEvent.click(button);
        });
        expect(onChange).toHaveBeenCalledWith("/{slug}blog");
        expect(textbox().value).toBe("/{slug}blog");
        expect(textbox().selectionStart).toBe(7);
        expect(textbox().selectionEnd).toBe(7);
    });

    it("from the All menu, gives the focus back to the input with the caret after the token", async () => {
        const { onChange } = setup();
        await focusInput();
        await act(async () => {
            textbox().setSelectionRange(1, 1);
        });
        const trigger = await screen.findByRole("button", { name: "All 7" });
        await act(async () => {
            fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
        });
        await act(async () => {
            fireEvent.click(await screen.findByText("Slug {slug}"));
        });
        await wait(10);
        expect(onChange).toHaveBeenCalledWith("/{slug}blog");
        expect(document.activeElement).toBe(textbox());
        expect(textbox().selectionStart).toBe(7);
        expect(textbox().selectionEnd).toBe(7);
    });

    it("a quick button used by keyboard gives the focus back with the caret after the token", async () => {
        setup();
        await focusInput();
        const button = await screen.findByRole("button", { name: "{slug}" });
        await act(async () => {
            textbox().setSelectionRange(1, 1);
            button.focus();
        });
        expect(document.activeElement).toBe(button);
        await act(async () => {
            fireEvent.click(button);
        });
        expect(document.activeElement).toBe(textbox());
        expect(textbox().selectionStart).toBe(7);
    });

    it("replaces the selected text with the placeholder", async () => {
        const { onChange } = setup();
        await focusInput();
        const button = await screen.findByRole("button", { name: "{slug}" });
        await act(async () => {
            textbox().setSelectionRange(1, 5);
        });
        await act(async () => {
            fireEvent.click(button);
        });
        expect(onChange).toHaveBeenCalledWith("/{slug}");
    });

    it("orders the quick placeholders and inserts a date one with the year format", async () => {
        const { onChange } = setup(
            {},
            {
                placeholders: [
                    ...EXTRA_PLACEHOLDERS,
                    {
                        key: "entry.firstPublishedOn",
                        label: "First published on",
                        kind: "date",
                        uniquePerEntry: false,
                        warning: null
                    },
                    {
                        key: "entry.entryId",
                        label: "Entry ID",
                        kind: "text",
                        uniquePerEntry: true,
                        warning: null
                    },
                    {
                        key: "entry.values.slug",
                        label: "Slug",
                        kind: "text",
                        uniquePerEntry: false,
                        warning: null
                    }
                ]
            }
        );
        await focusInput();
        await screen.findByRole("button", { name: "{entry.values.slug}" });
        const row = parentOf(screen.getByText("Insert"));
        const names = Array.from(row.querySelectorAll("button")).map(button => button.textContent);
        expect(names).toEqual([
            "{entry.values.slug}",
            "{entry.entryId}",
            "{entry.firstPublishedOn:date:YYYY}",
            "{year}",
            "{month}",
            "All 8"
        ]);
        await act(async () => {
            textbox().setSelectionRange(5, 5);
        });
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "{entry.firstPublishedOn:date:YYYY}" })
            );
        });
        expect(onChange).toHaveBeenCalledWith("/blog{entry.firstPublishedOn:date:YYYY}");
    });

    it("shows the placeholder's label in a tooltip on a quick button", async () => {
        setup();
        await focusInput();
        const button = await screen.findByRole("button", { name: "{slug}" });
        await act(async () => {
            fireEvent.pointerMove(button);
            fireEvent.focus(button);
        });
        const tooltip = await screen.findByRole("tooltip");
        expect(tooltip.textContent).toContain("Slug");
    });

    it("keeps the row while the All menu is open and inserts the picked one", async () => {
        const { onChange } = setup();
        await focusInput();
        const trigger = await screen.findByRole("button", { name: "All 7" });
        await act(async () => {
            fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
        });
        await blurInput(null);

        expect(screen.getByText("Insert")).toBeTruthy();
        expect(await screen.findByText("Titles can repeat.")).toBeTruthy();
        await act(async () => {
            fireEvent.click(await screen.findByText("Slug {slug}"));
        });
        expect(onChange).toHaveBeenCalledWith("/blog{slug}");
    });

    it("hides the row when focus leaves", async () => {
        setup();
        await focusInput();
        expect(await screen.findByText("Insert")).toBeTruthy();
        await blurInput(document.body);
        expect(screen.queryByText("Insert")).toBeNull();
    });

    it("a press on a control below the field clicks it: the row stays until the click", async () => {
        const outside = document.createElement("button");
        outside.textContent = "Cancel";
        let rowAtClick: boolean | null = null;
        const onClick = vi.fn(() => {
            rowAtClick = screen.queryByText("Insert") !== null;
        });
        outside.addEventListener("click", onClick);
        document.body.appendChild(outside);
        try {
            const { preview, list } = setup();
            await focusInput();
            expect(await screen.findByText("Insert")).toBeTruthy();

            await act(async () => {
                fireEvent.pointerDown(outside, { button: 0 });
                fireEvent.mouseDown(outside);
                outside.focus();
            });
            expect(screen.getByText("Insert")).toBeTruthy();
            await act(async () => {
                fireEvent.pointerUp(outside);
                fireEvent.mouseUp(outside);
                fireEvent.click(outside);
            });
            expect(onClick).toHaveBeenCalledTimes(1);
            expect(rowAtClick).toBe(true);

            await wait(10);
            expect(screen.queryByText("Insert")).toBeNull();
            expect(list).toHaveBeenCalledTimes(1);
            expect(preview).toHaveBeenCalledTimes(1);
        } finally {
            outside.remove();
        }
    });

    it("a non-primary press does not defer the blur", async () => {
        setup();
        await focusInput();
        expect(await screen.findByText("Insert")).toBeTruthy();
        await act(async () => {
            fireEvent.pointerDown(document.body, { button: 2 });
        });
        await blurInput(document.body);
        expect(screen.queryByText("Insert")).toBeNull();
    });

    it("a context menu ends the press: a later blur hides the row at once", async () => {
        setup();
        await focusInput();
        expect(await screen.findByText("Insert")).toBeTruthy();
        await act(async () => {
            fireEvent.pointerDown(document.body, { button: 0, ctrlKey: true });
            fireEvent.contextMenu(document.body);
        });
        await wait(10);
        await blurInput(document.body);
        expect(screen.queryByText("Insert")).toBeNull();
    });

    it("a pointercancel ends the press", async () => {
        setup();
        await focusInput();
        expect(await screen.findByText("Insert")).toBeTruthy();
        await act(async () => {
            fireEvent.pointerDown(document.body, { button: 0 });
            fireEvent.pointerCancel(document.body);
        });
        await blurInput(document.body);
        expect(screen.queryByText("Insert")).toBeNull();
    });

    it("removes its document listeners on unmount", () => {
        const remove = vi.spyOn(document, "removeEventListener");
        try {
            setup();
            cleanup();
            const types = remove.mock.calls.map(call => call[0]);
            for (const type of ["pointerdown", "pointerup", "pointercancel", "contextmenu"]) {
                expect(types).toContain(type);
            }
        } finally {
            remove.mockRestore();
        }
    });

    it("loads the placeholders once across focus visits", async () => {
        const { list } = setup();
        await focusInput();
        await blurInput(document.body);
        await focusInput();
        expect(list).toHaveBeenCalledTimes(1);
    });

    it("previews on focus and shows the URL line and a subtle warning", async () => {
        const { preview } = setup();
        await focusInput();
        expect(preview).toHaveBeenCalledWith("cms.entryUrlTemplate", "/blog", {
            modelId: "article"
        });
        expect(await screen.findByText("Preview: https://a.b/blog")).toBeTruthy();
        expect(screen.getByText("Careful.")).toBeTruthy();
    });

    it("puts the base URL before the previewed path", async () => {
        setup({ baseUrl: "https://site.com/" }, { previewUrl: "/blog/hello" });
        await focusInput();
        expect(await screen.findByText("Preview: https://site.com/blog/hello")).toBeTruthy();
    });

    it("shows a loader with Updating preview… while the preview loads", async () => {
        const { preview } = setup();
        preview.mockImplementationOnce(() => new Promise(() => undefined));
        await focusInput();
        expect(screen.getByText("Updating preview…")).toBeTruthy();
        expect(screen.queryByText("Preview: https://a.b/blog")).toBeNull();
    });

    it("shows the preview warnings only while focused", async () => {
        setup();
        await focusInput();
        expect(await screen.findByText("Careful.")).toBeTruthy();
        await blurInput(document.body);
        expect(screen.getByText("Preview: https://a.b/blog")).toBeTruthy();
        expect(screen.queryByText("Careful.")).toBeNull();
        // The fired focus out leaves the input the active element: blur it before the next focus.
        await act(async () => {
            textbox().blur();
        });
        await focusInput();
        expect(screen.getByText("Careful.")).toBeTruthy();
    });

    it("makes no preview without context", async () => {
        const { preview } = setup({ context: null });
        await focusInput();
        await wait(700);
        expect(preview).not.toHaveBeenCalled();
    });

    it("a re-focus with the same value makes no second preview", async () => {
        const { preview } = setup();
        await focusInput();
        await blurInput(document.body);
        await focusInput();
        expect(preview).toHaveBeenCalledTimes(1);
    });

    it("re-runs the preview 600 ms after an edit", async () => {
        const { preview, rerender } = setup();
        await focusInput();
        fireEvent.change(textbox(), { target: { value: "/news" } });
        rerender({ value: "/news" });
        expect(preview).toHaveBeenCalledTimes(1);
        await wait(700);
        expect(preview).toHaveBeenCalledTimes(2);
        expect(preview).toHaveBeenLastCalledWith("cms.entryUrlTemplate", "/news", {
            modelId: "article"
        });
    });

    it("puts the preview line above the incoming note", async () => {
        setup({ note: <span>{"Inherited note"}</span> });
        await focusInput();
        const line = await screen.findByText("Preview: https://a.b/blog");
        const note = screen.getByText("Inherited note");
        expect(line.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it.each([
        ["inherited", { inherited: true, readOnly: true }],
        ["read-only", { readOnly: true }]
    ])("an %s row shows no row and runs no preview", async (_name, props) => {
        const { list, preview } = setup(props);
        await focusInput();
        await wait(700);
        expect(screen.queryByText("Insert")).toBeNull();
        expect(list).not.toHaveBeenCalled();
        expect(preview).not.toHaveBeenCalled();
    });

    it("an inherited row is read only with the secondary look, a read-only one disabled", () => {
        setup({ inherited: true, readOnly: true });
        expect(textbox().readOnly).toBe(true);
        cleanup();
        setup({ readOnly: true });
        expect(textbox().disabled).toBe(true);
    });

    it("set, then inherited, then set again shows no old preview until the next focus", async () => {
        const { preview, rerender } = setup();
        await focusInput();
        expect(await screen.findByText("Preview: https://a.b/blog")).toBeTruthy();

        rerender({ inherited: true, readOnly: true });
        expect(screen.queryByText("Preview: https://a.b/blog")).toBeNull();

        rerender({});
        expect(screen.queryByText("Preview: https://a.b/blog")).toBeNull();
        expect(screen.queryByText("Careful.")).toBeNull();

        await act(async () => {
            textbox().blur();
        });
        await focusInput();
        expect(preview).toHaveBeenCalledTimes(2);
        expect(await screen.findByText("Preview: https://a.b/blog")).toBeTruthy();
    });

    it("after Override from the note, focusing the input loads the placeholders and previews", async () => {
        const { list, preview, rerender } = setup({
            inherited: true,
            readOnly: true,
            note: <button type={"button"}>{"Override"}</button>
        });
        await act(async () => {
            screen.getByRole("button", { name: "Override" }).focus();
        });
        rerender({ inherited: false, readOnly: false });

        await focusInput();
        expect(list).toHaveBeenCalledTimes(1);
        expect(preview).toHaveBeenCalledTimes(1);
        expect(await screen.findByRole("button", { name: "{slug}" })).toBeTruthy();
    });

    it("focusing the note's action is not a focus visit", async () => {
        const { list, preview } = setup({
            note: <button type={"button"}>{"Reset"}</button>
        });
        await act(async () => {
            screen.getByRole("button", { name: "Reset" }).focus();
        });
        await wait(50);
        expect(list).not.toHaveBeenCalled();
        expect(preview).not.toHaveBeenCalled();
        expect(screen.queryByText("Insert")).toBeNull();
    });

    it("reports typed text", () => {
        const { onChange } = setup();
        fireEvent.change(textbox(), { target: { value: "/news" } });
        expect(onChange).toHaveBeenCalledWith("/news");
    });
});
