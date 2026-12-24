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
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions/index.js";
import { DetachCopyPresenter as Abstraction } from "~/admin/presentation/Lifecycle/DetachCopy/abstractions.js";
import { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/DetachCopyPresenter.js";
import { DetachCopyDialog } from "./DetachCopyDialog.js";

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

interface IRenderOptions {
    detach?: ReturnType<typeof vi.fn>;
    taken?: boolean;
}

const renderDialog = (options: IRenderOptions = {}) => {
    const container = new Container();
    const detach =
        options.detach ??
        vi.fn(async () =>
            Result.ok({
                groupId: "g",
                rootMenuId: "m",
                slug: "footer-de",
                duplicating: false,
                slugLocked: false
            })
        );
    const check = vi.fn(async () =>
        Result.ok(
            options.taken
                ? { available: false, takenByTitle: "Main" }
                : { available: true, takenByTitle: null }
        )
    );
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: check
    } as unknown as CheckMenuSlugUseCase.Interface);
    container.registerInstance(DetachMenuCopyUseCase, {
        execute: detach
    } as unknown as DetachMenuCopyUseCase.Interface);
    container.register(DetachCopyPresenter);
    const presenter = container.resolve(Abstraction);
    render(
        <AdminUiProvider>
            <DetachCopyDialog presenter={presenter} />
        </AdminUiProvider>
    );
    return { presenter, detach };
};

const openIt = (presenter: Abstraction.Interface, onClosed?: (detached: boolean) => void) => {
    presenter.open({ menuId: "menu-2", title: "Footer", languageLabel: "German", onClosed });
};

const typeIdentifier = (value: string) => {
    fireEvent.change(screen.getByRole("textbox", { name: /New identifier/ }), {
        target: { value }
    });
};

describe("DetachCopyDialog", () => {
    it("renders nothing while closed", () => {
        renderDialog();
        expect(screen.queryByText("Detach German copy?")).toBeNull();
    });

    it("shows the title, the body, the field and Detach disabled", async () => {
        const { presenter } = renderDialog();
        openIt(presenter);
        expect(await screen.findByText("Detach German copy?")).toBeTruthy();
        expect(
            screen.getByText(
                "Footer (German) becomes its own menu under the identifier below. It stops syncing with the original. This can't be undone."
            )
        ).toBeTruthy();
        expect(screen.getByRole("textbox", { name: /New identifier/ })).toBeTruthy();
        const detach = screen.getByRole<HTMLButtonElement>("button", { name: "Detach" });
        expect(detach.disabled).toBe(true);
        expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    });

    it("enables Detach when available and detaches on click", async () => {
        const onClosed = vi.fn();
        const { presenter, detach } = renderDialog();
        openIt(presenter, onClosed);
        await screen.findByText("Detach German copy?");
        typeIdentifier("footer-de");
        await waitFor(() =>
            expect(screen.getByRole<HTMLButtonElement>("button", { name: "Detach" }).disabled).toBe(
                false
            )
        );
        fireEvent.click(screen.getByRole("button", { name: "Detach" }));
        await waitFor(() => expect(detach).toHaveBeenCalledWith("menu-2", "footer-de"));
        await waitFor(() => expect(onClosed).toHaveBeenCalledWith(true));
    });

    it("shows the taken message and keeps Detach disabled", async () => {
        const { presenter } = renderDialog({ taken: true });
        openIt(presenter);
        await screen.findByText("Detach German copy?");
        typeIdentifier("main");
        expect(await screen.findByText("Main already uses this identifier.")).toBeTruthy();
        expect(screen.getByRole<HTMLButtonElement>("button", { name: "Detach" }).disabled).toBe(
            true
        );
    });

    it("shows a failure in an Alert", async () => {
        const detach = vi.fn(async () => Result.fail(new NavigationMenuNotACopyError("menu-2")));
        const { presenter } = renderDialog({ detach });
        openIt(presenter);
        await screen.findByText("Detach German copy?");
        typeIdentifier("footer-de");
        await waitFor(() =>
            expect(screen.getByRole<HTMLButtonElement>("button", { name: "Detach" }).disabled).toBe(
                false
            )
        );
        fireEvent.click(screen.getByRole("button", { name: "Detach" }));
        expect(await screen.findByText("This menu is no longer a copy.")).toBeTruthy();
    });

    it("calls onClosed(false) exactly once on Cancel", async () => {
        const onClosed = vi.fn();
        const { presenter } = renderDialog();
        openIt(presenter, onClosed);
        await screen.findByText("Detach German copy?");
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(presenter.vm.open).toBe(false));
        expect(onClosed).toHaveBeenCalledTimes(1);
        expect(onClosed).toHaveBeenCalledWith(false);
    });
});
