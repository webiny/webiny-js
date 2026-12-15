// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { Container } from "@webiny/di";
import { AdminUiProvider } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import { RouterPresenter } from "@webiny/app/features/router/abstractions.js";
import { RouteElementRegistry } from "@webiny/app/presentation/router/abstractions.js";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import { Routes } from "~/admin/routes.js";
import { SettingRow } from "~/admin/presentation/Settings/SettingRow.js";
import type { SettingRowVm } from "~/admin/presentation/Settings/SettingRowVm.js";
import type { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/abstractions.js";
import type { NodeFormPresenter } from "~/admin/presentation/MenuEditor/NodeForm/abstractions.js";
import type { NodeOverridesVm } from "~/admin/presentation/MenuEditor/NodeForm/NodeOverridesVm.js";
import { NodeOverridesSection } from "./NodeOverridesSection.js";

vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning_amber.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error_outline.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check_circle.svg", () => ({ ReactComponent: () => null }));

const OVERRIDE_KEY = "entryUrlTemplate";
const SETTING_KEY = "cms.entryUrlTemplate";

/** Renders its label and error, as a registered input does. */
const TemplateInput = ({
    value,
    readOnly,
    inherited,
    note,
    label,
    error,
    onChange,
    settingKey
}: SettingInputProps) => (
    <div>
        <span>{label}</span>
        <input
            aria-label={`input ${settingKey}`}
            value={String(value)}
            disabled={readOnly}
            readOnly={inherited}
            onChange={event => onChange(event.target.value)}
        />
        {error ? <span>{error}</span> : null}
        <div>{note}</div>
    </div>
);

const level = (name: SettingsLevelValues["level"], values: Record<string, unknown> = {}) => ({
    level: name,
    language: null,
    values
});

const labelFor = (values: SettingsLevelValues): string => {
    switch (values.level) {
        case "node":
            return "this node";
        case "menu":
            return "this menu";
        default:
            return "site-wide";
    }
};

interface IRowOptions {
    own?: string;
    menu?: string;
    readOnly?: boolean;
    error?: string | null;
    warnings?: string[];
    /** A site-wide level after the menu level. */
    global?: string;
}

/** A node row built the way the presenter builds it. */
const createRow = (options: IRowOptions = {}): SettingRowVm => {
    const owned = options.own !== undefined;
    const chain: SettingChainEntry[] = [
        {
            level: level("node", owned ? { [OVERRIDE_KEY]: options.own } : {}),
            key: owned ? OVERRIDE_KEY : null,
            value: options.own,
            used: owned
        },
        {
            level: level("menu"),
            key: options.menu === undefined ? null : "cms.entryUrlTemplate",
            value: options.menu,
            used: !owned && options.menu !== undefined
        }
    ];
    if (options.global !== undefined) {
        chain.push({
            level: level("global", { "cms.entryUrlTemplate": options.global }),
            key: "cms.entryUrlTemplate",
            value: options.global,
            used: !owned && options.menu === undefined
        });
    }
    return SettingRow.from({
        key: OVERRIDE_KEY,
        field: {
            key: "cms.entryUrlTemplate",
            label: "Entry URL",
            group: "CMS",
            description: null
        },
        scope: { level: "node", language: null, label: "this node" },
        ownValue: options.own,
        owned,
        chain,
        levelLabel: labelFor,
        valueLabels: null,
        baseUrl: null,
        trailingSlash: null,
        error: options.error ?? null,
        warnings: options.warnings ?? [],
        readOnly: options.readOnly ?? false
    }).toVm();
};

const createVm = (overrides: Partial<NodeOverridesVm> = {}): NodeOverridesVm => ({
    loading: false,
    error: null,
    rows: [createRow({ menu: "/menu/{slug}" })],
    missing: [],
    canOpenSettings: true,
    ...overrides
});

interface ISetupNodeForm {
    setOverride: Mock;
    setOwnOverride: Mock;
    inputFor: Mock;
    contextFor: Mock;
}

interface ISetupResult {
    nodeForm: ISetupNodeForm;
    retry: Mock;
    goToRoute: Mock;
}

const setup = (vm: NodeOverridesVm | null): ISetupResult => {
    const nodeForm = {
        vm: { overrides: vm },
        setOverride: vi.fn(),
        setOwnOverride: vi.fn(),
        inputFor: vi.fn(() => TemplateInput),
        contextFor: vi.fn(() => ({ modelId: "article" }))
    };
    const retry = vi.fn();
    const menuSettings = { retry, levelLabel: labelFor };
    const goToRoute = vi.fn();
    const container = new Container();
    container.registerInstance(RouterPresenter, {
        goToRoute,
        goBack: vi.fn(),
        getLink: vi.fn(() => "/navigation/settings"),
        addTransitionGuard: vi.fn(),
        isTransitionBlocked: vi.fn(() => false),
        unblockTransition: vi.fn(),
        confirmTransition: vi.fn(),
        cancelTransition: vi.fn(),
        bootstrap: vi.fn()
    } as unknown as RouterPresenter.Interface);
    container.registerInstance(RouteElementRegistry, {
        register: vi.fn()
    } as unknown as RouteElementRegistry.Interface);
    render(
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <NodeOverridesSection
                    nodeForm={nodeForm as unknown as NodeFormPresenter.Interface}
                    menuSettings={menuSettings as unknown as MenuSettingsPresenter.Interface}
                />
            </DiContainerProvider>
        </AdminUiProvider>
    );
    return { nodeForm, retry, goToRoute };
};

const MISSING_TEXT =
    "Article has no Entry URL set, so this node has no URL. Set one in navigation settings or override it here.";

/** The closest ancestor matching the selector, which the test expects to exist. */
const closestOf = (element: HTMLElement, selector: string): HTMLElement => {
    const found = element.closest<HTMLElement>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
};

describe("NodeOverridesSection", () => {
    afterEach(() => {
        cleanup();
    });

    it("renders nothing without overridable settings", () => {
        setup(null);

        expect(screen.queryByText("URL")).toBeNull();
    });

    it("stacks the separator and the first field at gap-sm", () => {
        setup(createVm());
        const stack = closestOf(screen.getByText("URL"), ".gap-sm");
        const body = stack.querySelectorAll<HTMLElement>(":scope > *")[1];
        expect(stack.children).toHaveLength(2);
        expect(body.contains(screen.getByText("Entry URL"))).toBe(true);
    });

    it("shows the URL separator and an inherited row with its source and action", () => {
        const { nodeForm } = setup(createVm());

        expect(screen.getByText("URL")).not.toBeNull();
        expect(screen.getByText("Entry URL")).not.toBeNull();
        expect(screen.getByText("From this menu")).not.toBeNull();
        expect(screen.getByDisplayValue("/menu/{slug}")).not.toBeNull();

        expect(screen.getByRole("button", { name: "Override on this node" })).not.toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Override on this node" }));
        expect(nodeForm.setOwnOverride).toHaveBeenCalledWith(OVERRIDE_KEY);
    });

    it("renders an overridden row with the resolved input and context; Use inherited removes it", () => {
        const { nodeForm } = setup(createVm({ rows: [createRow({ own: "/node/{slug}" })] }));

        expect(screen.getByText("Overridden on this node")).not.toBeNull();
        expect(nodeForm.inputFor).toHaveBeenCalledWith(OVERRIDE_KEY);
        expect(nodeForm.contextFor).toHaveBeenCalledWith(OVERRIDE_KEY);

        fireEvent.change(screen.getByLabelText(`input ${SETTING_KEY}`), {
            target: { value: "/x/{slug}" }
        });
        expect(nodeForm.setOverride).toHaveBeenCalledWith(OVERRIDE_KEY, "/x/{slug}");

        fireEvent.click(screen.getByRole("button", { name: "Use inherited" }));
        expect(nodeForm.setOverride).toHaveBeenCalledWith(OVERRIDE_KEY, undefined);
    });

    it("shows the row's save issue and save warning", () => {
        setup(
            createVm({
                rows: [
                    createRow({
                        own: "/node",
                        error: "The template is invalid.",
                        warnings: ["The template looks wrong."]
                    })
                ]
            })
        );

        expect(screen.getByText("The template is invalid.")).not.toBeNull();
        expect(screen.queryByText("The template looks wrong.")).toBeNull();
        fireEvent.focus(screen.getByLabelText(`input ${SETTING_KEY}`));
        expect(screen.getByText("The template looks wrong.")).not.toBeNull();
    });

    it("opens the site-wide settings from the winning level of the chain", () => {
        const { goToRoute } = setup(createVm({ rows: [createRow({ global: "/g/{slug}" })] }));

        fireEvent.click(screen.getByRole("button", { name: "Why this value?" }));
        fireEvent.click(screen.getByRole("button", { name: "Open site-wide settings" }));
        expect(goToRoute).toHaveBeenCalledWith(Routes.Settings, { scope: "global" });
    });

    it("has no settings link in the chain without canOpenSettings", () => {
        setup(createVm({ rows: [createRow({ global: "/g/{slug}" })], canOpenSettings: false }));

        fireEvent.click(screen.getByRole("button", { name: "Why this value?" }));
        expect(screen.queryByRole("button", { name: "Open site-wide settings" })).toBeNull();
    });

    it("prompts when nothing is set and opens the navigation settings", () => {
        const { goToRoute } = setup(
            createVm({ rows: [createRow()], missing: [{ field: "Entry URL", segment: "Article" }] })
        );

        expect(screen.getByText(MISSING_TEXT)).not.toBeNull();
        fireEvent.click(screen.getByRole("link", { name: "Open settings" }));
        expect(goToRoute).toHaveBeenCalledWith(Routes.Settings);
    });

    it("shows Open settings as a link inside the Alert text", () => {
        setup(
            createVm({ rows: [createRow()], missing: [{ field: "Entry URL", segment: "Article" }] })
        );

        const link = screen.getByRole("link", { name: "Open settings" });
        expect(link.getAttribute("href")).toBe("/navigation/settings");
        expect(link.parentElement?.textContent).toContain(MISSING_TEXT);
    });

    it("has no Open settings without canReadSettings", () => {
        setup(
            createVm({
                rows: [createRow()],
                missing: [{ field: "Entry URL", segment: "Article" }],
                canOpenSettings: false
            })
        );

        expect(screen.getByText(MISSING_TEXT)).not.toBeNull();
        expect(screen.queryByRole("link", { name: "Open settings" })).toBeNull();
    });

    it("shows a loader while the settings context loads", () => {
        setup(createVm({ loading: true, rows: [] }));

        expect(screen.getByText("URL")).not.toBeNull();
        expect(screen.queryByText("Entry URL")).toBeNull();
    });

    it("shows the load error with Try again", () => {
        const { retry } = setup(createVm({ error: "Could not load.", rows: [] }));

        expect(screen.getByText("Could not load.")).not.toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(retry).toHaveBeenCalledTimes(1);
    });

    it("disables the input and the action on a read-only row", () => {
        setup(createVm({ rows: [createRow({ own: "/node", readOnly: true })] }));

        expect(screen.getByLabelText(`input ${SETTING_KEY}`)).toHaveProperty("disabled", true);
        expect(screen.getByRole("button", { name: "Use inherited" })).toHaveProperty(
            "disabled",
            true
        );
    });
});
