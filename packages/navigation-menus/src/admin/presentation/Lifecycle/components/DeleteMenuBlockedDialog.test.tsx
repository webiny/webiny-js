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
import type { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import type { MenuDeleteBlockedState } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import { MenuDeleteDialogTexts } from "~/admin/presentation/Lifecycle/DeleteMenu/MenuDeleteDialogTexts.js";
import { DeleteMenuBlockedDialog } from "./DeleteMenuBlockedDialog.js";

vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));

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

const DIALOG: MenuDeleteBlockedState = {
    kind: "blocked",
    menuId: "main",
    title: "Main menu",
    canDeleteMenu: false,
    copies: [
        {
            menuId: "main-de",
            title: "Hauptmenü",
            slug: "main",
            languageLabel: "German",
            canDetach: true,
            detachDisabledReason: null,
            canDelete: true,
            deleteDisabledReason: null
        }
    ]
};

const TEXTS = MenuDeleteDialogTexts.from(DIALOG).toVm();

/** The dialog only calls the request methods, and none runs in this test. */
const createPresenter = (): DeleteMenuPresenter.Interface => ({
    vm: { dialog: DIALOG, dialogTexts: TEXTS },
    open: vi.fn(),
    confirmDelete: vi.fn(async () => undefined),
    closeDeleteDialog: vi.fn(),
    requestCopyDelete: vi.fn(),
    requestRootDelete: vi.fn(),
    copyDetached: vi.fn(),
    dispose: vi.fn()
});

describe("DeleteMenuBlockedDialog", () => {
    it("shows each copy as its language name with Detach and Delete and no status text", async () => {
        const presenter = createPresenter();
        render(
            <AdminUiProvider>
                <DeleteMenuBlockedDialog
                    presenter={presenter}
                    dialog={DIALOG}
                    texts={TEXTS}
                    onDetach={vi.fn()}
                />
            </AdminUiProvider>
        );

        const dialog = within(await screen.findByRole("dialog"));
        expect(dialog.getByText("German")).toBeTruthy();
        expect(dialog.getByRole("button", { name: "Detach" })).toBeTruthy();
        expect(dialog.getByRole("button", { name: "Delete" })).toBeTruthy();
        expect(dialog.queryByText(/Published|Draft|Unpublished|Changes pending|Manual/)).toBeNull();
    });
});
