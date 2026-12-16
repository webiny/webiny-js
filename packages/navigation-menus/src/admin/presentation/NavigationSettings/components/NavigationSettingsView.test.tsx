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
import { waitFor } from "@testing-library/react";
import { within } from "@testing-library/react";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { CompositionProvider } from "@webiny/app";
import { DiContainerProvider } from "@webiny/app";
import { Properties } from "@webiny/react-properties";
import { LocalStorageFeature } from "@webiny/app/features/localStorage/feature.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { NavigationMenusConfig } from "~/admin/config/NavigationMenusConfig.js";
import { NavigationSettingsStaleError } from "~/admin/domain/errors.js";
import type { NavigationSettingsState } from "~/admin/domain/settings/NavigationSettingsState.js";
import { GetCodeChangesUseCase } from "~/admin/features/GetCodeChanges/abstractions/index.js";
import { LoadNavigationSettingsUseCase } from "~/admin/features/LoadNavigationSettings/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { RebuildAllMenusUseCase } from "~/admin/features/RebuildAllMenus/abstractions/index.js";
import { SettingKeySegments } from "~/admin/features/SettingKeySegments/abstractions.js";
import { UpdateNavigationSettingsUseCase } from "~/admin/features/UpdateNavigationSettings/abstractions/index.js";
import type { NavigationSettingsPresenter } from "~/admin/presentation/NavigationSettings/abstractions.js";
import { NavigationSettingsPresenterFeature } from "~/admin/presentation/NavigationSettings/feature.js";
import { NavigationSettingsView } from "./NavigationSettingsView.js";

const leaveGuard = vi.hoisted(() => vi.fn());

vi.mock("~/admin/presentation/MenuEditor/components/useEditorLeaveGuard.js", () => ({
    useEditorLeaveGuard: leaveGuard
}));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error_outline.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/settings.svg", () => ({ ReactComponent: () => <svg /> }));

interface ISetupOptions {
    baseUrl?: string;
    canEdit?: boolean;
    outdatedMenus?: number;
    segmented?: boolean;
    scope?: string | null;
}

interface ISetupResult {
    rebuildAll: ReturnType<typeof vi.fn>;
    presenter: () => NavigationSettingsPresenter.Interface;
    loadSettings: ReturnType<typeof vi.fn>;
    updateSettings: ReturnType<typeof vi.fn>;
}

const ARTICLE_ENTRY = "cms.models.article.entryUrlTemplate";

const createState = (baseUrl: string | undefined, segmented: boolean): NavigationSettingsState => {
    const state: NavigationSettingsState = {
        settings: {
            global: baseUrl === undefined ? {} : { baseUrl },
            languages: { de: { baseUrl: "https://de.example.com" } }
        },
        hash: "hash-1",
        fields: [{ key: "baseUrl", label: "Base URL", group: "General", description: null }]
    };
    if (segmented) {
        state.settings.global[ARTICLE_ENTRY] = "/a";
        state.fields.push({
            key: "cms.models.*.entryUrlTemplate",
            label: "Entry URL",
            group: "CMS",
            description: null
        });
    }
    return state;
};

const setup = async (options: ISetupOptions = {}): Promise<ISetupResult> => {
    const container = new Container();
    const state = createState(
        "baseUrl" in options ? options.baseUrl : "https://example.com",
        options.segmented ?? false
    );
    const loadSettings = vi.fn(async () => Result.ok(state));
    container.registerInstance(LoadNavigationSettingsUseCase, {
        execute: loadSettings
    } as unknown as LoadNavigationSettingsUseCase.Interface);
    const updateSettings = vi.fn(async () =>
        Result.ok({ settings: state.settings, hash: "hash-2", warnings: [] })
    );
    container.registerInstance(UpdateNavigationSettingsUseCase, {
        execute: updateSettings
    } as unknown as UpdateNavigationSettingsUseCase.Interface);
    container.registerInstance(GetCodeChangesUseCase, {
        execute: vi.fn(async () =>
            Result.ok({
                builtMenus: 5,
                outdatedMenus: options.outdatedMenus ?? 0,
                changes: [{ part: "settings", names: [] }],
                truncated: false
            })
        )
    } as unknown as GetCodeChangesUseCase.Interface);
    const rebuildAll = vi.fn(async () => Result.ok(undefined));
    container.registerInstance(RebuildAllMenusUseCase, {
        execute: rebuildAll
    } as unknown as RebuildAllMenusUseCase.Interface);
    container.registerInstance(NavigationMenuPermissions, {
        canEdit: vi.fn(() => options.canEdit ?? true),
        canRead: vi.fn(() => true)
    } as unknown as NavigationMenuPermissions.Interface);
    container.registerInstance(ListLanguagesUseCase, {
        execute: vi.fn(async () =>
            Result.ok([
                { id: "1", code: "en", name: "English" },
                { id: "2", code: "de", name: "German" }
            ])
        )
    } as unknown as ListLanguagesUseCase.Interface);

    if (options.segmented) {
        container.registerInstance(SettingKeySegments, {
            prefix: "cms.models",
            label: "Per model",
            list: vi.fn(async () => Result.ok([{ value: "article", label: "Article" }]))
        } as unknown as SettingKeySegments.Interface);
    }

    LocalStorageFeature.register(container, { prefix: "test" });

    const resolve = vi.spyOn(NavigationSettingsPresenterFeature, "resolve");

    render(
        <CompositionProvider>
            <Properties name={"AdminConfig"}>
                <AdminUiProvider>
                    <DiContainerProvider container={container}>
                        <NavigationMenusConfig>
                            <NavigationMenusConfig.SettingsField settingKey={"baseUrl"} />
                        </NavigationMenusConfig>
                        <NavigationSettingsView scope={options.scope ?? null} />
                    </DiContainerProvider>
                </AdminUiProvider>
            </Properties>
        </CompositionProvider>
    );
    await screen.findByRole("heading", { name: /Navigation settings · / });

    return {
        presenter: () => resolve.mock.results.at(-1)?.value.presenter,
        loadSettings,
        updateSettings,
        rebuildAll
    };
};

const button = (name: string): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>("button", { name });

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
    Element.prototype.scrollIntoView ??= () => undefined;
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.releasePointerCapture ??= () => undefined;
});

/** The parent element, which the test expects to exist. */
const parentOf = (element: HTMLElement): HTMLElement => {
    const parent = element.parentElement;
    if (!parent) {
        throw new Error("The element has no parent.");
    }
    return parent;
};

describe("NavigationSettingsView", () => {
    afterEach(() => {
        cleanup();
        leaveGuard.mockClear();
    });

    it("opens the scope of the route", async () => {
        await setup({ scope: "language:de" });
        expect(
            screen.getByRole("heading", { name: /Navigation settings · German/ })
        ).not.toBeNull();
    });

    it("shows the scopes, the info alert and the scope's title", async () => {
        await setup();
        expect(screen.getByText("Site-wide")).not.toBeNull();
        expect(screen.getByText("English")).not.toBeNull();
        expect(screen.getByText("German")).not.toBeNull();
        expect(screen.getAllByText("1 set")).toHaveLength(1);
        expect(screen.queryByText("0 set")).toBeNull();
        expect(screen.getByText("Applies to")).not.toBeNull();
        expect(screen.getByText("Languages override site-wide")).not.toBeNull();
        expect(screen.getByText("Default for every language")).not.toBeNull();
        expect(screen.getByText("1 value set")).not.toBeNull();
        expect(screen.getByText("Nothing set")).not.toBeNull();
        expect(
            screen.getByText(
                "Empty values come from site-wide. Menus and single nodes can override these."
            )
        ).not.toBeNull();
        expect(
            screen.getByText(
                "The most specific wins: node, then menu, then language, then site-wide."
            )
        ).not.toBeNull();

        fireEvent.click(screen.getByText("German"));
        expect(
            screen.getByRole("heading", { name: /Navigation settings · German/ })
        ).not.toBeNull();
    });

    it("wires the segment item footer to the presenter's cancel", async () => {
        const { presenter } = await setup({ segmented: true });
        fireEvent.click(await screen.findByText("Article"));
        const done = screen.getByRole("button", { name: "Done" });
        const footer = parentOf(parentOf(done));
        act(() => {
            presenter().setValue(ARTICLE_ENTRY, "/changed");
        });
        expect(presenter().vm.openSegmentItem).not.toBeNull();
        fireEvent.click(within(footer).getByRole("button", { name: "Cancel" }));
        expect(presenter().vm.openSegmentItem).toBeNull();
        expect(presenter().vm.dirty).toBe(false);
        expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
    });

    it("renders a section without segment groups as plain rows, not a list", async () => {
        await setup();
        expect(screen.getByText("Base URL")).not.toBeNull();
        expect(screen.queryByText("Defaults")).toBeNull();
        expect(screen.queryByText(/Items use the defaults/)).toBeNull();
    });

    it("warns about a missing base URL until it is set", async () => {
        const { presenter } = await setup({ baseUrl: undefined });
        const text = "Base URL is not set, so menu URLs are relative.";
        expect(screen.queryByText(text)).not.toBeNull();
        act(() => {
            presenter().setValue("baseUrl", "https://example.com");
        });
        expect(screen.queryByText(text)).toBeNull();
    });

    it("sets the base URL warning as a small subtle alert whose action focuses the input", async () => {
        const { presenter } = await setup({ baseUrl: undefined });
        const text = screen.getByText("Base URL is not set, so menu URLs are relative.");
        const alert = text.closest("[class*='bg-warning-subtle']");
        expect(alert?.className).toContain("text-sm");
        fireEvent.click(button("Set base URL"));
        expect(document.activeElement).toBe(screen.getByLabelText(/Base URL/));
        expect(presenter().vm.focusKey).toBeNull();
    });

    it("enables Save and Cancel while dirty and guards leaving", async () => {
        const { presenter, updateSettings } = await setup();
        expect(button("Save").disabled).toBe(true);
        expect(button("Cancel").disabled).toBe(true);
        expect(leaveGuard).toHaveBeenLastCalledWith(
            false,
            "Your changes to the navigation settings will be lost."
        );

        act(() => {
            presenter().setValue("baseUrl", "https://changed.example.com");
        });
        expect(button("Save").disabled).toBe(false);
        expect(button("Cancel").disabled).toBe(false);
        expect(leaveGuard).toHaveBeenLastCalledWith(
            true,
            "Your changes to the navigation settings will be lost."
        );

        fireEvent.click(button("Save"));
        await waitFor(() => expect(updateSettings).toHaveBeenCalledTimes(1));
    });

    it("disables Save without edit permission", async () => {
        const { presenter } = await setup({ canEdit: false });
        act(() => {
            presenter().setValue("baseUrl", "https://changed.example.com");
        });
        expect(button("Save").disabled).toBe(true);
    });

    it("opens the stale dialog on a stale save and reloads from it", async () => {
        const { presenter, updateSettings, loadSettings } = await setup();
        updateSettings.mockResolvedValueOnce(Result.fail(new NavigationSettingsStaleError()));
        act(() => {
            presenter().setValue("baseUrl", "https://changed.example.com");
        });
        fireEvent.click(button("Save"));

        await screen.findByText("These settings changed");
        expect(
            screen.getByText(
                "Someone saved the navigation settings after you opened them. Reload to see them. Your edits here will be lost."
            )
        ).not.toBeNull();

        fireEvent.click(button("Reload"));
        await waitFor(() => expect(loadSettings).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.queryByText("These settings changed")).toBeNull());
    });

    it("shows the code-changed banner and rebuilds from its action", async () => {
        const { rebuildAll } = await setup({ outdatedMenus: 3 });
        expect(screen.getByText("Code changed since the last build")).not.toBeNull();
        expect(screen.getByText("3 of 5 menus were built with older code.")).not.toBeNull();
        fireEvent.click(button("Rebuild all 3 menus"));
        await waitFor(() => expect(rebuildAll).toHaveBeenCalledTimes(1));
        await screen.findByText("Rebuild started.");
        expect(button("Rebuild all 3 menus").disabled).toBe(true);
    });

    it("keeps the banner out of the form, above the split view", async () => {
        await setup({ outdatedMenus: 3 });
        const banner = screen.getByText("Code changed since the last build");
        const heading = screen.getByRole("heading", { name: /Navigation settings · Site-wide/ });
        expect(heading.closest(".webiny-data-list")?.contains(banner)).toBe(false);
        expect(banner.closest(".webiny-split-view")).toBeNull();
    });

    it("has no banner and no rebuild button when nothing is outdated", async () => {
        await setup();
        expect(screen.queryByText("Code changed since the last build")).toBeNull();
        expect(screen.queryByRole("button", { name: "Rebuild all menus" })).toBeNull();
    });

    it("has no banner without edit permission", async () => {
        await setup({ canEdit: false, outdatedMenus: 3 });
        expect(screen.queryByText("Code changed since the last build")).toBeNull();
        expect(screen.queryByRole("button", { name: "Rebuild all 3 menus" })).toBeNull();
    });

    it("shows the settings icon in the title row and Applies to as a level 6 heading", async () => {
        await setup();
        // The icon's label comes first; the title row holds no block element inside the heading.
        const heading = screen.getByRole("heading", {
            name: /^Settings\s*Navigation settings · Site-wide/
        });
        expect(heading.querySelector("div")).toBeNull();
        expect(screen.getByRole("heading", { level: 6, name: "Applies to" })).not.toBeNull();
    });
});
