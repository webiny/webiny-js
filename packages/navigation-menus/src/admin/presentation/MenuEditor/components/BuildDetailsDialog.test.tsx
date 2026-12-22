// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { BuildStatusVm } from "~/admin/presentation/MenuEditor/BuildStatus/abstractions.js";
import { BuildDetailsDialog } from "./BuildDetailsDialog.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));

const createVm = (overrides: Partial<BuildStatusVm> = {}): BuildStatusVm => ({
    kind: "notBuilt",
    tag: null,
    building: false,
    languages: [],
    failedLabels: [],
    failedExplanation: null,
    liveCount: 0,
    totalCount: 0,
    detailsOpen: true,
    nodeIssues: {},
    targetTitles: {},
    canRebuild: true,
    canStop: true,
    rebuildDisabledReason: null,
    notBuiltReason: null,
    ...overrides
});

const renderDialog = (vm: BuildStatusVm): void => {
    const presenter = {
        build: { vm, closeDetails: vi.fn(), rebuild: vi.fn() }
    } as unknown as MenuEditorPresenter.Interface;
    render(
        <AdminUiProvider>
            <BuildDetailsDialog presenter={presenter} />
        </AdminUiProvider>
    );
};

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

describe("BuildDetailsDialog", () => {
    it("shows the reason under a not-built language", () => {
        renderDialog(
            createVm({
                languages: [
                    {
                        menuId: "main",
                        label: "English (US)",
                        state: "notBuilt",
                        builtAt: null,
                        errorMessage: null,
                        text: "Not built",
                        reason: "Only published menus are built. Publish this menu."
                    },
                    {
                        menuId: "main-de",
                        label: "Deutsch",
                        state: "live",
                        builtAt: "2026-12-04T10:00:00.000Z",
                        errorMessage: null,
                        text: "Live · built ",
                        reason: null
                    }
                ]
            })
        );

        const dialog = screen.getByRole("dialog");
        expect(
            within(dialog).getByText("Only published menus are built. Publish this menu.")
        ).toBeTruthy();
        expect(within(dialog).getAllByText("Not built").length).toBeGreaterThan(0);
    });

    it("shows only the state text for a not-built language without a reason", () => {
        renderDialog(
            createVm({
                languages: [
                    {
                        menuId: "main",
                        label: "English (US)",
                        state: "notBuilt",
                        builtAt: null,
                        errorMessage: null,
                        text: "Not built",
                        reason: null
                    }
                ]
            })
        );

        expect(screen.queryByText(/Only published menus/)).toBeNull();
        expect(within(screen.getByRole("dialog")).getAllByText("Not built").length).toBeGreaterThan(
            0
        );
    });

    it("shows the rebuild explanation only while languages fail", () => {
        const explanation =
            "Rebuild runs the whole menu: it retries Deutsch and rebuilds the live languages.";
        renderDialog(createVm({ failedLabels: ["Deutsch"], failedExplanation: explanation }));
        expect(within(screen.getByRole("dialog")).getByText(explanation)).toBeTruthy();

        cleanup();
        renderDialog(createVm());
        expect(screen.queryByText(/Rebuild runs the whole menu/)).toBeNull();
    });
});
