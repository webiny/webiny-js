// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { NavigationSettingsPresenter } from "~/admin/presentation/NavigationSettings/abstractions.js";
import type { NavigationSettingsVm } from "~/admin/presentation/NavigationSettings/abstractions.js";
import { CodeChangedAlert } from "./CodeChangedAlert.js";

vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error_outline.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));

const createPresenter = (vm: Partial<NavigationSettingsVm>) => {
    const rebuildAll = vi.fn(async () => undefined);
    const presenter = {
        vm: {
            canEdit: true,
            rebuildAllDisabledReason: null,
            codeChanges: {
                title: "Code changed since the last build",
                lines: ["Settings", "3 of 5 menus were built with older code."],
                note: null,
                actionText: "Rebuild all 3 menus",
                pending: false
            },
            ...vm
        },
        rebuildAll
    } as unknown as NavigationSettingsPresenter.Interface;
    return { presenter, rebuildAll };
};

const renderAlert = (presenter: NavigationSettingsPresenter.Interface) =>
    render(
        <AdminUiProvider>
            <CodeChangedAlert presenter={presenter} />
        </AdminUiProvider>
    );

/** The reason a disabled action gives to assistive technology (`aria-describedby`). */
const describedReason = (element: HTMLElement): string | null => {
    const id = element.closest("[aria-describedby]")?.getAttribute("aria-describedby");
    return id ? (document.getElementById(id)?.textContent ?? null) : null;
};

describe("CodeChangedAlert", () => {
    afterEach(cleanup);

    it("shows the title, the lines and the action that rebuilds", () => {
        const { presenter, rebuildAll } = createPresenter({});
        renderAlert(presenter);
        expect(screen.getByText("Code changed since the last build")).not.toBeNull();
        expect(screen.getByText("Settings")).not.toBeNull();
        expect(screen.getByText("3 of 5 menus were built with older code.")).not.toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Rebuild all 3 menus" }));
        expect(rebuildAll).toHaveBeenCalledTimes(1);
    });

    it("shows the note as small text under the lines", () => {
        const { presenter } = createPresenter({
            codeChanges: {
                title: "Code changed since the last build",
                lines: ["Settings"],
                note: "Only the latest 500 builds were checked.",
                actionText: "Rebuild all 3 menus",
                pending: false
            }
        });
        renderAlert(presenter);
        const note = screen.getByText("Only the latest 500 builds were checked.");
        expect(note.className).toContain("text-sm");
    });

    it("disables the action once a rebuild was started", () => {
        const { presenter } = createPresenter({
            rebuildAllDisabledReason: "A rebuild was started."
        });
        renderAlert(presenter);
        const action = screen.getByRole<HTMLButtonElement>("button", {
            name: "Rebuild all 3 menus"
        });
        expect(action.disabled).toBe(true);
        expect(describedReason(action)).toBe("A rebuild was started.");
    });

    it("disables the action and shows the pending label while the request runs", () => {
        const { presenter, rebuildAll } = createPresenter({
            codeChanges: {
                title: "Code changed since the last build",
                lines: ["Settings"],
                note: null,
                actionText: "Starting the rebuild…",
                pending: true
            }
        });
        renderAlert(presenter);
        const action = screen.getByRole<HTMLButtonElement>("button", {
            name: "Starting the rebuild…"
        });
        expect(action.disabled).toBe(true);
        fireEvent.click(action);
        expect(rebuildAll).not.toHaveBeenCalled();
    });

    it("has no action without edit permission", () => {
        const { presenter } = createPresenter({ canEdit: false });
        renderAlert(presenter);
        expect(screen.queryByRole("button", { name: "Rebuild all 3 menus" })).toBeNull();
    });

    it("renders nothing without code changes", () => {
        const { presenter } = createPresenter({ codeChanges: null });
        renderAlert(presenter);
        expect(screen.queryByText("Code changed since the last build")).toBeNull();
    });
});
