// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions.js";
import { CreateMenuUseCase } from "~/admin/features/CreateMenu/abstractions.js";
import { NewMenuPresenter as Abstraction } from "../abstractions.js";
import { NewMenuPresenter } from "../NewMenuPresenter.js";
import { NewMenuDialog } from "./NewMenuDialog.js";

vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));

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

describe("NewMenuDialog", () => {
    it("submits on Enter in the Identifier input", async () => {
        const container = new Container();
        const create = vi.fn(async () => Result.ok("menu-1#0001"));
        container.registerInstance(CheckMenuSlugUseCase, {
            execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
        } as unknown as CheckMenuSlugUseCase.Interface);
        container.registerInstance(CreateMenuUseCase, {
            execute: create
        } as unknown as CreateMenuUseCase.Interface);
        container.register(NewMenuPresenter);
        const presenter = container.resolve(Abstraction);
        render(
            <AdminUiProvider>
                <NewMenuDialog presenter={presenter} onCreated={vi.fn()} />
            </AdminUiProvider>
        );
        presenter.open();
        await screen.findByText("New menu");
        fireEvent.change(screen.getByRole("textbox", { name: /Title/ }), {
            target: { value: "Main" }
        });
        await waitFor(() => expect(presenter.vm.canSubmit).toBe(true));
        fireEvent.keyDown(screen.getByRole("textbox", { name: /Identifier/ }), { key: "Enter" });
        await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    });
});
