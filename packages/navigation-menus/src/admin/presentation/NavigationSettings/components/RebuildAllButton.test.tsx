// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { INavigationSettingsPresenter, NavigationSettingsVm } from "../abstractions.js";
import { RebuildAllButton } from "./RebuildAllButton.js";

const createPresenter = (vm: Partial<NavigationSettingsVm>) => {
    const rebuildAll = vi.fn(async () => undefined);
    const presenter = {
        vm: { canEdit: true, rebuildAllDisabledReason: null, ...vm },
        rebuildAll
    } as unknown as INavigationSettingsPresenter;
    return { presenter, rebuildAll };
};

const renderButton = (presenter: INavigationSettingsPresenter) =>
    render(
        <AdminUiProvider>
            <RebuildAllButton presenter={presenter} />
        </AdminUiProvider>
    );

/** The reason a disabled action gives to assistive technology (`aria-describedby`). */
const describedReason = (element: HTMLElement): string | null => {
    const id = element.closest("[aria-describedby]")?.getAttribute("aria-describedby");
    return id ? (document.getElementById(id)?.textContent ?? null) : null;
};

describe("RebuildAllButton", () => {
    afterEach(cleanup);

    it("rebuilds all menus on click", () => {
        const { presenter, rebuildAll } = createPresenter({});
        renderButton(presenter);
        const button = screen.getByRole("button", { name: "Rebuild all menus" });
        expect(describedReason(button)).toBeNull();
        fireEvent.click(button);
        expect(rebuildAll).toHaveBeenCalledTimes(1);
    });

    it("is disabled with its reason once a rebuild was started", () => {
        const { presenter } = createPresenter({
            rebuildAllDisabledReason: "A rebuild was started."
        });
        renderButton(presenter);
        const button = screen.getByRole("button", { name: "Rebuild all menus" });
        expect((button as HTMLButtonElement).disabled).toBe(true);
        expect(describedReason(button)).toBe("A rebuild was started.");
    });

    it("is absent without edit permission", () => {
        const { presenter } = createPresenter({ canEdit: false });
        renderButton(presenter);
        expect(screen.queryByRole("button", { name: "Rebuild all menus" })).toBeNull();
    });
});
