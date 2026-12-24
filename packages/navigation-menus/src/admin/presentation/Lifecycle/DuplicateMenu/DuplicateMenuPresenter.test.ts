import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { autorun } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { NavigationMenuDuplicatingError } from "~/admin/domain/errors.js";
import { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import type { MenuSlugCheck } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DuplicateMenuGroupUseCase } from "~/admin/features/DuplicateMenuGroup/abstractions/index.js";
import { DuplicateMenuPresenter as Abstraction } from "./abstractions.js";
import { DuplicateMenuPresenter } from "./DuplicateMenuPresenter.js";

const AVAILABLE: MenuSlugCheck = { available: true, takenByTitle: null };

const GROUP: MenuGroupData = {
    groupId: "group-2",
    rootMenuId: "menu-2",
    slug: "main-copy",
    duplicating: true,
    slugLocked: false
};

interface ISetupOptions {
    duplicate?: ReturnType<typeof vi.fn>;
}

const setup = (options: ISetupOptions = {}) => {
    const check = vi.fn(async () => Result.ok(AVAILABLE));
    const duplicate = options.duplicate ?? vi.fn(async () => Result.ok(GROUP));
    const container = new Container();
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: check
    } as unknown as CheckMenuSlugUseCase.Interface);
    container.registerInstance(DuplicateMenuGroupUseCase, {
        execute: duplicate
    } as unknown as DuplicateMenuGroupUseCase.Interface);
    container.register(DuplicateMenuPresenter);
    const presenter = container.resolve(Abstraction);
    return { presenter, check, duplicate };
};

const settle = async (ms = 300) => {
    await vi.advanceTimersByTimeAsync(ms);
};

describe("DuplicateMenuPresenter", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("prefills the title and the identifier follows it", async () => {
        const { presenter } = setup();
        expect(presenter.vm.open).toBe(false);
        presenter.open({ menuId: "menu-1", title: "Main" });
        expect(presenter.vm.open).toBe(true);
        expect(presenter.vm.title).toBe("Main (copy)");
        expect(presenter.vm.identifier).toBe("main-copy");
        await settle();
        expect(presenter.vm.identifierFeedback.note).toBe("Available");
        expect(presenter.vm.canSubmit).toBe(true);
    });

    it("follows the title until the identifier is edited", () => {
        const { presenter } = setup();
        presenter.open({ menuId: "menu-1", title: "Main" });
        presenter.setTitle("Footer links");
        expect(presenter.vm.identifier).toBe("footer-links");
        presenter.setIdentifier("my-footer");
        presenter.setTitle("Other");
        expect(presenter.vm.identifier).toBe("my-footer");
    });

    it("sends the group input with the trimmed title and returns the group", async () => {
        const { presenter, duplicate } = setup();
        presenter.open({ menuId: "menu-1", title: "Main" });
        presenter.setTitle("  Footer  ");
        await settle();
        const group = await presenter.submit();
        expect(group).toEqual(GROUP);
        expect(duplicate).toHaveBeenCalledWith({
            menuId: "menu-1",
            slug: "footer",
            title: "Footer"
        });
        expect(presenter.vm.open).toBe(false);
    });

    it("disables submit for a blank title", async () => {
        const { presenter } = setup();
        presenter.open({ menuId: "menu-1", title: "Main" });
        presenter.setTitle("   ");
        presenter.setIdentifier("main-copy");
        await settle();
        expect(presenter.vm.canSubmit).toBe(false);
    });

    it("re-checks on SlugTaken and shows no error", async () => {
        const duplicate = vi.fn(async () =>
            Result.fail(new NavigationMenuSlugTakenError("main-copy"))
        );
        const { presenter, check } = setup({ duplicate });
        presenter.open({ menuId: "menu-1", title: "Main" });
        await settle();
        expect(check).toHaveBeenCalledTimes(1);
        const group = await presenter.submit();
        expect(group).toBeNull();
        expect(check).toHaveBeenCalledTimes(2);
        expect(presenter.vm.alert).toBeNull();
        expect(presenter.vm.open).toBe(true);
    });

    it("shows another failure's message", async () => {
        const duplicate = vi.fn(async () => Result.fail(new DomainError({ message: "Boom" })));
        const { presenter } = setup({ duplicate });
        presenter.open({ menuId: "menu-1", title: "Main" });
        await settle();
        const group = await presenter.submit();
        expect(group).toBeNull();
        expect(presenter.vm.alert).toBe("Boom");
        expect(presenter.vm.duplicating).toBe(false);
    });

    it("ignores close while duplicating", async () => {
        let release: (
            value: Result<MenuGroupData, DomainError | NavigationMenuSlugTakenError>
        ) => void = () => undefined;
        const duplicate = vi.fn(
            () =>
                new Promise<Result<MenuGroupData, DomainError | NavigationMenuSlugTakenError>>(
                    resolve => {
                        release = resolve;
                    }
                )
        );
        const { presenter } = setup({ duplicate });
        presenter.open({ menuId: "menu-1", title: "Main" });
        await settle();
        const pending = presenter.submit();
        presenter.close();
        expect(presenter.vm.open).toBe(true);
        release(Result.ok(GROUP));
        await pending;
        expect(presenter.vm.open).toBe(false);
    });

    it("dispose closes the dialog and drops its error", async () => {
        const duplicate = vi.fn(async () => Result.fail(new DomainError({ message: "Boom" })));
        const { presenter } = setup({ duplicate });
        presenter.open({ menuId: "menu-1", title: "Main" });
        await settle();
        await presenter.submit();
        expect(presenter.vm.alert).toBe("Boom");

        presenter.dispose();

        expect(presenter.vm.open).toBe(false);
        expect(presenter.vm.alert).toBeNull();
        expect(presenter.vm.alert).toBeNull();
    });

    it("dispose cancels the pending check", async () => {
        const { presenter, check } = setup();
        presenter.open({ menuId: "menu-1", title: "Main" });
        presenter.dispose();
        await settle();
        expect(check).not.toHaveBeenCalled();
    });

    it("shows the Duplicating message", async () => {
        const error = new NavigationMenuDuplicatingError("group-1");
        const duplicate = vi.fn(async () => Result.fail(error));
        const { presenter } = setup({ duplicate });
        presenter.open({ menuId: "menu-1", title: "Main" });
        await settle();
        await presenter.submit();
        expect(presenter.vm.alert).toBe("This menu is still being duplicated.");
    });

    it("does not re-check after dispose when a late SlugTaken answer arrives", async () => {
        let release: (
            value: Result<MenuGroupData, DomainError | NavigationMenuSlugTakenError>
        ) => void = () => undefined;
        const duplicate = vi.fn(
            () =>
                new Promise<Result<MenuGroupData, DomainError | NavigationMenuSlugTakenError>>(
                    resolve => {
                        release = resolve;
                    }
                )
        );
        const { presenter, check } = setup({ duplicate });
        presenter.open({ menuId: "menu-1", title: "Main" });
        await settle();
        const pending = presenter.submit();
        presenter.dispose();
        release(Result.fail(new NavigationMenuSlugTakenError("main-copy")));
        await pending;
        expect(check).toHaveBeenCalledTimes(1);
    });

    it("names the new menu by the trimmed title and notes the identifier check", async () => {
        const { presenter } = setup();
        presenter.open({ menuId: "menu-1", title: "Main" });
        presenter.setTitle("  Footer  ");
        expect(presenter.vm.newMenuTitle).toBe("Footer");
        expect(presenter.vm.identifierFeedback.note).toBe("Checking…");
        await settle();
        expect(presenter.vm.identifierFeedback).toEqual({
            note: "Available",
            validation: undefined
        });
    });

    it("updates the alert after the first read and clears it on close", async () => {
        const duplicate = vi.fn(async () => Result.fail(new DomainError({ message: "Boom" })));
        const { presenter } = setup({ duplicate });
        const alerts: Array<string | null> = [];
        const stop = autorun(() => {
            alerts.push(presenter.vm.alert);
        });
        presenter.open({ menuId: "menu-1", title: "Main" });
        await settle();
        await presenter.submit();
        expect(alerts[alerts.length - 1]).toBe("Boom");

        presenter.close();
        stop();

        expect(alerts[0]).toBeNull();
        expect(presenter.vm.alert).toBeNull();
    });
});
