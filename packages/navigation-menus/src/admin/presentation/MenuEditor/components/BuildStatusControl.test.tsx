// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { BuildStatusVm } from "~/admin/presentation/MenuEditor/BuildStatus/abstractions.js";
import { BuildStatusControl } from "./BuildStatusControl.js";

const createVm = (overrides: Partial<BuildStatusVm> = {}): BuildStatusVm => ({
    kind: "notBuilt",
    notBuiltReason: null,
    tag: { before: "Not built", time: null, after: "" },
    building: false,
    languages: [],
    failedLabels: [],
    failedExplanation: null,
    liveCount: 0,
    totalCount: 0,
    detailsOpen: false,
    nodeIssues: {},
    targetTitles: {},
    canRebuild: true,
    canStop: true,
    rebuildDisabledReason: null,
    ...overrides
});

const renderControl = (vm: BuildStatusVm): void => {
    const presenter = { build: { vm } } as unknown as MenuEditorPresenter.Interface;
    render(
        <AdminUiProvider>
            <BuildStatusControl presenter={presenter} />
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

describe("BuildStatusControl", () => {
    it("explains a not-built tag in a tooltip", async () => {
        renderControl(createVm({ notBuiltReason: "Only published menus are built." }));

        fireEvent.pointerMove(screen.getByText("Not built"));

        const tooltip = await screen.findByRole("tooltip", {}, { timeout: 2000 });
        expect(tooltip.textContent).toContain("Only published menus are built.");
    });

    it("shows the tag without a tooltip when there is no reason", () => {
        renderControl(createVm());

        fireEvent.pointerMove(screen.getByText("Not built"));

        expect(screen.queryByRole("tooltip")).toBeNull();
    });
});
