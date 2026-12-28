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
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { CreateMenuUseCase } from "~/admin/features/CreateMenu/abstractions/index.js";
import { NewMenuPresenter as Abstraction } from "~/admin/presentation/NewMenu/abstractions.js";
import { NewMenuPresenter } from "~/admin/presentation/NewMenu/NewMenuPresenter.js";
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
    Element.prototype.scrollIntoView ??= () => undefined;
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

    it("shows a failed identifier check as a field note and keeps Create enabled", async () => {
        const container = new Container();
        container.registerInstance(CheckMenuSlugUseCase, {
            execute: vi.fn(async () => Result.fail(new DomainError({ message: "Network down" })))
        } as unknown as CheckMenuSlugUseCase.Interface);
        container.registerInstance(CreateMenuUseCase, {
            execute: vi.fn()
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

        await screen.findByText(
            "Couldn't check this identifier. You can still create the menu; it's checked again when you do."
        );
        expect(screen.queryByText("Network down")).toBeNull();
        expect(screen.queryByRole("alert")).toBeNull();
        const create = screen.getByRole<HTMLButtonElement>("button", { name: "Create menu" });
        expect(create.disabled).toBe(false);
    });

    it("shows a create failure as an Alert with the message and keeps the input", async () => {
        const container = new Container();
        container.registerInstance(CheckMenuSlugUseCase, {
            execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
        } as unknown as CheckMenuSlugUseCase.Interface);
        container.registerInstance(CreateMenuUseCase, {
            execute: vi.fn(async () => Result.fail(new DomainError({ message: "Boom" })))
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
        fireEvent.click(screen.getByRole("button", { name: "Create menu" }));

        await screen.findByText("Couldn't create the menu: Boom");
        expect(presenter.vm.open).toBe(true);
        expect(screen.getByRole<HTMLInputElement>("textbox", { name: /Title/ }).value).toBe("Main");
    });

    it("lists the languages as name and code", async () => {
        const container = new Container();
        container.registerInstance(CheckMenuSlugUseCase, {
            execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
        } as unknown as CheckMenuSlugUseCase.Interface);
        container.registerInstance(CreateMenuUseCase, {
            execute: vi.fn()
        } as unknown as CreateMenuUseCase.Interface);
        container.registerInstance(ListLanguagesUseCase, {
            execute: vi.fn(async () =>
                Result.ok([
                    { id: "1", code: "de-DE", name: "Deutsch" },
                    { id: "2", code: "fr-FR", name: "" }
                ])
            )
        } as unknown as ListLanguagesUseCase.Interface);
        container.register(NewMenuPresenter);
        const presenter = container.resolve(Abstraction);
        render(
            <AdminUiProvider>
                <NewMenuDialog presenter={presenter} onCreated={vi.fn()} />
            </AdminUiProvider>
        );
        presenter.open();
        await screen.findByText("New menu");
        await waitFor(() => expect(presenter.vm.languageSelectOptions).toHaveLength(3));

        fireEvent.keyDown(screen.getByRole("combobox", { name: /Language/ }), { key: "Enter" });

        expect(await screen.findByRole("option", { name: "Deutsch (de-DE)" })).toBeTruthy();
        expect(screen.getByRole("option", { name: "fr-FR" })).toBeTruthy();
    });
});
