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
import { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import type { MenuSlugCheck } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions/index.js";
import { DetachCopyPresenter as Abstraction } from "./abstractions.js";
import { DetachCopyPresenter } from "./DetachCopyPresenter.js";

const AVAILABLE: MenuSlugCheck = { available: true, takenByTitle: null };

const GROUP: MenuGroupData = {
    groupId: "group-2",
    rootMenuId: "menu-2",
    slug: "footer-de",
    duplicating: false,
    slugLocked: false
};

interface ISetupOptions {
    detach?: ReturnType<typeof vi.fn>;
}

const setup = (options: ISetupOptions = {}) => {
    const check = vi.fn(async () => Result.ok(AVAILABLE));
    const detach = options.detach ?? vi.fn(async () => Result.ok(GROUP));
    const container = new Container();
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: check
    } as unknown as CheckMenuSlugUseCase.Interface);
    container.registerInstance(DetachMenuCopyUseCase, {
        execute: detach
    } as unknown as DetachMenuCopyUseCase.Interface);
    container.register(DetachCopyPresenter);
    const presenter = container.resolve(Abstraction);
    return { presenter, check, detach };
};

const settle = async (ms = 300) => {
    await vi.advanceTimersByTimeAsync(ms);
};

const openIt = async (presenter: Abstraction.Interface, onClosed?: (d: boolean) => void) => {
    presenter.open({ menuId: "menu-2", title: "Footer", languageLabel: "German", onClosed });
};

describe("DetachCopyPresenter", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("opens with the title and body naming the menu and the language", () => {
        const { presenter } = setup();
        expect(presenter.vm.open).toBe(false);
        openIt(presenter);
        expect(presenter.vm.open).toBe(true);
        expect(presenter.vm.title).toBe("Detach German copy?");
        expect(presenter.vm.body).toBe(
            "Footer (German) becomes its own menu under the identifier below. It stops syncing with the original. This can't be undone."
        );
        expect(presenter.vm.identifier).toBe("");
        expect(presenter.vm.canSubmit).toBe(false);
    });

    it("enables submit only when the identifier is available", async () => {
        const { presenter } = setup();
        openIt(presenter);
        presenter.setIdentifier("footer-de");
        expect(presenter.vm.identifierFeedback.note).toBe("Checking…");
        expect(presenter.vm.canSubmit).toBe(false);
        await settle();
        expect(presenter.vm.identifierFeedback.note).toBe("Available");
        expect(presenter.vm.canSubmit).toBe(true);
    });

    it("sends the menu id and the slug and returns true", async () => {
        const { presenter, detach } = setup();
        const onClosed = vi.fn();
        openIt(presenter, onClosed);
        presenter.setIdentifier("footer-de");
        await settle();
        const submitted = await presenter.submit();
        expect(submitted).toBe(true);
        expect(detach).toHaveBeenCalledWith("menu-2", "footer-de");
        expect(presenter.vm.open).toBe(false);
        expect(onClosed).toHaveBeenCalledTimes(1);
        expect(onClosed).toHaveBeenCalledWith(true);
    });

    it("calls onClosed(false) once on close", () => {
        const { presenter } = setup();
        const onClosed = vi.fn();
        openIt(presenter, onClosed);
        presenter.close();
        presenter.close();
        expect(presenter.vm.open).toBe(false);
        expect(onClosed).toHaveBeenCalledTimes(1);
        expect(onClosed).toHaveBeenCalledWith(false);
    });

    it("re-checks on SlugTaken and shows no error", async () => {
        const detach = vi.fn(async () =>
            Result.fail(new NavigationMenuSlugTakenError("footer-de"))
        );
        const { presenter, check } = setup({ detach });
        openIt(presenter);
        presenter.setIdentifier("footer-de");
        await settle();
        expect(check).toHaveBeenCalledTimes(1);
        const submitted = await presenter.submit();
        expect(submitted).toBe(false);
        expect(check).toHaveBeenCalledTimes(2);
        expect(presenter.vm.alert).toBeNull();
        expect(presenter.vm.open).toBe(true);
    });

    it("shows the NotACopy text", async () => {
        const detach = vi.fn(async () => Result.fail(new NavigationMenuNotACopyError("menu-2")));
        const { presenter } = setup({ detach });
        openIt(presenter);
        presenter.setIdentifier("footer-de");
        await settle();
        await presenter.submit();
        expect(presenter.vm.alert).toBe("This menu is no longer a copy.");
        expect(presenter.vm.detaching).toBe(false);
    });

    it("shows the Duplicating message", async () => {
        const error = new NavigationMenuDuplicatingError("group-1");
        const detach = vi.fn(async () => Result.fail(error));
        const { presenter } = setup({ detach });
        openIt(presenter);
        presenter.setIdentifier("footer-de");
        await settle();
        await presenter.submit();
        expect(presenter.vm.alert).toBe("This menu is still being duplicated.");
    });

    it("shows another failure's message", async () => {
        const detach = vi.fn(async () => Result.fail(new DomainError({ message: "Boom" })));
        const { presenter } = setup({ detach });
        openIt(presenter);
        presenter.setIdentifier("footer-de");
        await settle();
        await presenter.submit();
        expect(presenter.vm.alert).toBe("Boom");
    });

    it("ignores close while detaching", async () => {
        let release: (
            value: Result<MenuGroupData, DomainError | NavigationMenuSlugTakenError>
        ) => void = () => undefined;
        const detach = vi.fn(
            () =>
                new Promise<Result<MenuGroupData, DomainError | NavigationMenuSlugTakenError>>(
                    resolve => {
                        release = resolve;
                    }
                )
        );
        const { presenter } = setup({ detach });
        const onClosed = vi.fn();
        openIt(presenter, onClosed);
        presenter.setIdentifier("footer-de");
        await settle();
        const pending = presenter.submit();
        expect(presenter.vm.detaching).toBe(true);
        expect(presenter.vm.canSubmit).toBe(false);
        presenter.close();
        expect(presenter.vm.open).toBe(true);
        expect(onClosed).not.toHaveBeenCalled();
        release(Result.ok(GROUP));
        await pending;
        expect(onClosed).toHaveBeenCalledWith(true);
    });

    it("dispose closes the dialog and drops its onClosed and error", async () => {
        const detach = vi.fn(async () => Result.fail(new DomainError({ message: "Boom" })));
        const { presenter } = setup({ detach });
        const onClosed = vi.fn();
        openIt(presenter, onClosed);
        presenter.setIdentifier("footer-de");
        await settle();
        await presenter.submit();
        expect(presenter.vm.alert).toBe("Boom");

        presenter.dispose();
        presenter.close();

        expect(presenter.vm.open).toBe(false);
        expect(presenter.vm.alert).toBeNull();
        expect(presenter.vm.alert).toBeNull();
        expect(onClosed).not.toHaveBeenCalled();
    });

    it("dispose cancels the pending check", async () => {
        const { presenter, check } = setup();
        openIt(presenter);
        presenter.setIdentifier("footer-de");
        presenter.dispose();
        await settle();
        expect(check).not.toHaveBeenCalled();
    });

    it("does not re-check after dispose when a late SlugTaken answer arrives", async () => {
        let release: (
            value: Result<MenuGroupData, DomainError | NavigationMenuSlugTakenError>
        ) => void = () => undefined;
        const detach = vi.fn(
            () =>
                new Promise<Result<MenuGroupData, DomainError | NavigationMenuSlugTakenError>>(
                    resolve => {
                        release = resolve;
                    }
                )
        );
        const { presenter, check } = setup({ detach });
        openIt(presenter);
        presenter.setIdentifier("footer-de");
        await settle();
        const pending = presenter.submit();
        presenter.dispose();
        release(Result.fail(new NavigationMenuSlugTakenError("footer-de")));
        await pending;
        expect(check).toHaveBeenCalledTimes(1);
    });

    it("notes the identifier check and updates the alert after the first read", async () => {
        const detach = vi.fn(async () => Result.fail(new DomainError({ message: "Boom" })));
        const { presenter } = setup({ detach });
        const alerts: Array<string | null> = [];
        const notes: Array<string | undefined> = [];
        const stop = autorun(() => {
            alerts.push(presenter.vm.alert);
            notes.push(presenter.vm.identifierFeedback.note);
        });
        openIt(presenter);
        presenter.setIdentifier("footer-de");
        await settle();
        expect(notes[notes.length - 1]).toBe("Available");
        await presenter.submit();
        expect(alerts[alerts.length - 1]).toBe("Boom");

        presenter.close();
        stop();

        expect(alerts[0]).toBeNull();
        expect(presenter.vm.alert).toBeNull();
    });
});
