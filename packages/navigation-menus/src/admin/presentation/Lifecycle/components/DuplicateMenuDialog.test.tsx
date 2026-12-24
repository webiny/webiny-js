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
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DuplicateMenuGroupUseCase } from "~/admin/features/DuplicateMenuGroup/abstractions/index.js";
import { DuplicateMenuPresenter as Abstraction } from "~/admin/presentation/Lifecycle/DuplicateMenu/abstractions.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { DuplicateMenuDialog } from "./DuplicateMenuDialog.js";

vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));

const GROUP = {
    groupId: "g",
    rootMenuId: "m",
    slug: "main-copy",
    duplicating: true,
    slugLocked: false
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

const renderDialog = (onDuplicated = vi.fn()) => {
    const container = new Container();
    const duplicate = vi.fn(async () => Result.ok(GROUP));
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
    } as unknown as CheckMenuSlugUseCase.Interface);
    container.registerInstance(DuplicateMenuGroupUseCase, {
        execute: duplicate
    } as unknown as DuplicateMenuGroupUseCase.Interface);
    container.register(DuplicateMenuPresenter);
    const presenter = container.resolve(Abstraction);
    render(
        <AdminUiProvider>
            <DuplicateMenuDialog presenter={presenter} onDuplicated={onDuplicated} />
        </AdminUiProvider>
    );
    return { presenter, duplicate, onDuplicated };
};

describe("DuplicateMenuDialog", () => {
    it("renders nothing while closed", () => {
        renderDialog();
        expect(screen.queryByText("Duplicate as new menu")).toBeNull();
    });

    it("shows the prefilled fields, the info Alert and the actions", async () => {
        const { presenter } = renderDialog();
        presenter.open({ menuId: "menu-1", title: "Main" });
        expect(await screen.findByText("Duplicate as new menu")).toBeTruthy();
        expect(screen.getByRole<HTMLInputElement>("textbox", { name: /Title/ }).value).toBe(
            "Main (copy)"
        );
        expect(
            screen.getByRole<HTMLInputElement>("textbox", { name: /New identifier/ }).value
        ).toBe("main-copy");
        expect(
            screen.getByText(
                "Copies the original and all its language copies with their sync modes. Everything starts as a draft."
            )
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Duplicate" })).toBeTruthy();
    });

    it("disables Duplicate until the identifier is available, then duplicates", async () => {
        const { presenter, duplicate, onDuplicated } = renderDialog();
        presenter.open({ menuId: "menu-1", title: "Main" });
        await screen.findByText("Duplicate as new menu");
        expect(screen.getByRole<HTMLButtonElement>("button", { name: "Duplicate" }).disabled).toBe(
            true
        );
        await waitFor(() =>
            expect(
                screen.getByRole<HTMLButtonElement>("button", { name: "Duplicate" }).disabled
            ).toBe(false)
        );
        fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
        await waitFor(() =>
            expect(duplicate).toHaveBeenCalledWith({
                menuId: "menu-1",
                slug: "main-copy",
                title: "Main (copy)"
            })
        );
        await waitFor(() => expect(onDuplicated).toHaveBeenCalledWith(GROUP, "Main (copy)"));
    });

    it("typing a title moves the identifier", async () => {
        const { presenter } = renderDialog();
        presenter.open({ menuId: "menu-1", title: "Main" });
        await screen.findByText("Duplicate as new menu");
        fireEvent.change(screen.getByRole("textbox", { name: /Title/ }), {
            target: { value: "Footer links" }
        });
        expect(
            screen.getByRole<HTMLInputElement>("textbox", { name: /New identifier/ }).value
        ).toBe("footer-links");
    });
});
