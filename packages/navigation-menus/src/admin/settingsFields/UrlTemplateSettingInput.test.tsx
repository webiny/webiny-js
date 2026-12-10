// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import { ListSettingPlaceholdersUseCase } from "~/admin/features/ListSettingPlaceholders/abstractions.js";
import { PreviewSettingUseCase } from "~/admin/features/PreviewSetting/abstractions.js";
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

const setup = (props: Partial<SettingInputProps> = {}) => {
    const list = vi.fn(async () =>
        Result.ok([
            { key: "slug", label: "Slug", kind: "field", uniquePerEntry: true, warning: null },
            {
                key: "title",
                label: "Title",
                kind: "field",
                uniquePerEntry: false,
                warning: { code: "w", message: "Titles can repeat." }
            }
        ])
    );
    const preview = vi.fn(async () =>
        Result.ok({
            url: "https://a.b/blog",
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

describe("UrlTemplateSettingInput", () => {
    it("renders the value and makes no request on its own", async () => {
        const { list, preview } = setup();
        expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("/blog");
        await act(async () => undefined);
        expect(list).not.toHaveBeenCalled();
        expect(preview).not.toHaveBeenCalled();
    });

    it("loads the placeholders when the menu opens and inserts the picked one", async () => {
        const { list, onChange } = setup();
        const trigger = screen.getByRole("button", { name: "Insert placeholder" });
        await act(async () => {
            fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
        });

        expect(list).toHaveBeenCalledWith("cms.entryUrlTemplate", { modelId: "article" });
        expect(await screen.findByText("Titles can repeat.")).toBeTruthy();
        await act(async () => {
            fireEvent.click(await screen.findByText("Slug {slug}"));
        });
        expect(onChange).toHaveBeenCalledWith("/blog{slug}");
    });

    it("runs the preview only when asked and shows the URL and warnings", async () => {
        const { preview } = setup();
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Preview URL" }));
        });
        expect(preview).toHaveBeenCalledWith("cms.entryUrlTemplate", "/blog", {
            modelId: "article"
        });
        expect(await screen.findByText("https://a.b/blog")).toBeTruthy();
        expect(screen.getByText("Careful.")).toBeTruthy();
    });

    it("drops the preview result when the row becomes inherited", async () => {
        const { rerender } = setup();
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Preview URL" }));
        });
        expect(await screen.findByText("https://a.b/blog")).toBeTruthy();

        rerender({ inherited: true, readOnly: true });

        expect(screen.queryByText("https://a.b/blog")).toBeNull();
        expect(screen.queryByText("Careful.")).toBeNull();
    });

    it("hides Preview URL without context", () => {
        setup({ context: null });
        expect(screen.queryByRole("button", { name: "Preview URL" })).toBeNull();
    });

    it("read-only disables the input and Insert placeholder, Preview URL stays", () => {
        setup({ readOnly: true });
        expect((screen.getByRole("textbox") as HTMLInputElement).disabled).toBe(true);
        expect(
            (screen.getByRole("button", { name: "Insert placeholder" }) as HTMLButtonElement)
                .disabled
        ).toBe(true);
        expect(
            (screen.getByRole("button", { name: "Preview URL" }) as HTMLButtonElement).disabled
        ).toBe(false);
    });

    it("shows neither Insert placeholder nor Preview URL on an inherited row", () => {
        setup({ inherited: true });
        expect(screen.queryByRole("button", { name: "Insert placeholder" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Preview URL" })).toBeNull();
        expect((screen.getByRole("textbox") as HTMLInputElement).readOnly).toBe(true);
    });

    it("reports typed text", () => {
        const { onChange } = setup();
        fireEvent.change(screen.getByRole("textbox"), { target: { value: "/news" } });
        expect(onChange).toHaveBeenCalledWith("/news");
    });
});
