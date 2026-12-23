import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { autorun } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import type { MenuSlugCheck } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { CreateMenuUseCase } from "~/admin/features/CreateMenu/abstractions/index.js";
import { NewMenuPresenter as Abstraction } from "./abstractions.js";
import { NewMenuPresenter } from "./NewMenuPresenter.js";

type CheckResult = Result<MenuSlugCheck, DomainError>;

interface ISetupOptions {
    languages?: LanguageDto[] | null;
    /** The languages read fails with this message. */
    languagesError?: string;
    check?: (slug: string) => Promise<CheckResult>;
    create?: Mock;
}

interface IDeferredCheck {
    promise: Promise<CheckResult>;
    resolve: (check: MenuSlugCheck) => void;
}

const AVAILABLE: MenuSlugCheck = { available: true, takenByTitle: null };

const deferred = (): IDeferredCheck => {
    let resolve: (check: MenuSlugCheck) => void = () => undefined;
    const promise = new Promise<CheckResult>(res => {
        resolve = check => res(Result.ok(check));
    });
    return { promise, resolve };
};

const setup = (options: ISetupOptions = {}) => {
    const check = vi.fn(options.check ?? (async () => Result.ok(AVAILABLE)));
    const create = options.create ?? vi.fn(async () => Result.ok("menu-1#0001"));
    const container = new Container();
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: check
    } as unknown as CheckMenuSlugUseCase.Interface);
    container.registerInstance(CreateMenuUseCase, {
        execute: create
    } as unknown as CreateMenuUseCase.Interface);
    const languagesError = options.languagesError;
    if (languagesError) {
        container.registerInstance(ListLanguagesUseCase, {
            execute: vi.fn(async () => Result.fail(new DomainError({ message: languagesError })))
        } as unknown as ListLanguagesUseCase.Interface);
    } else if (options.languages) {
        container.registerInstance(ListLanguagesUseCase, {
            execute: vi.fn(async () => Result.ok(options.languages))
        } as unknown as ListLanguagesUseCase.Interface);
    }
    container.register(NewMenuPresenter);
    const presenter = container.resolve(Abstraction);
    return { presenter, check, create };
};

const settle = async (ms = 300) => {
    await vi.advanceTimersByTimeAsync(ms);
};

describe("NewMenuPresenter", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("starts closed and open() opens it empty with Any language", () => {
        const { presenter } = setup();
        expect(presenter.vm.open).toBe(false);

        presenter.open();

        expect(presenter.vm.open).toBe(true);
        expect(presenter.vm.title).toBe("");
        expect(presenter.vm.identifier).toBe("");
        expect(presenter.vm.language).toBeNull();
        expect(presenter.vm.identifierFeedback).toEqual({ note: undefined, validation: undefined });
        expect(presenter.vm.canSubmit).toBe(false);
    });

    it("fills the identifier from the title until the identifier is edited", () => {
        const { presenter } = setup();
        presenter.open();

        presenter.setTitle("Main menu");
        expect(presenter.vm.identifier).toBe("main-menu");

        presenter.setIdentifier("primary");
        presenter.setTitle("Other title");

        expect(presenter.vm.identifier).toBe("primary");
    });

    it("goes missing, checking, available", async () => {
        const { presenter, check } = setup();
        presenter.open();
        expect(presenter.vm.identifierFeedback).toEqual({ note: undefined, validation: undefined });

        presenter.setTitle("Main menu");
        expect(presenter.vm.identifierFeedback.note).toBe("Checking…");
        expect(check).not.toHaveBeenCalled();

        await settle();

        expect(check).toHaveBeenCalledWith("main-menu");
        expect(presenter.vm.identifierFeedback.note).toBe("Available");
    });

    it("names the owner of a taken identifier", async () => {
        const { presenter } = setup({
            check: async () => Result.ok({ available: false, takenByTitle: "Main menu" })
        });
        presenter.open();
        presenter.setTitle("Main");

        await settle();

        expect(presenter.vm.identifierFeedback.validation).toEqual({
            isValid: false,
            message: "Main menu already uses this identifier."
        });
        expect(presenter.vm.canSubmit).toBe(false);
    });

    it("is invalid without a check call for an identifier the API would refuse", async () => {
        const { presenter, check } = setup();
        presenter.open();
        presenter.setTitle("Menu");

        presenter.setIdentifier("Not Valid!");
        await settle();
        expect(presenter.vm.identifierFeedback.validation).toEqual({
            isValid: false,
            message: "Use lowercase letters, numbers and hyphens."
        });

        presenter.setIdentifier("a");
        await settle();
        expect(presenter.vm.identifierFeedback.validation).toEqual({
            isValid: false,
            message: "Use lowercase letters, numbers and hyphens."
        });

        presenter.setIdentifier("a".repeat(65));
        await settle();
        expect(presenter.vm.identifierFeedback.validation).toEqual({
            isValid: false,
            message: "Use lowercase letters, numbers and hyphens."
        });

        expect(check).not.toHaveBeenCalled();
        expect(presenter.vm.canSubmit).toBe(false);
    });

    it("is missing again when the identifier is cleared", async () => {
        const { presenter, check } = setup();
        presenter.open();
        presenter.setTitle("Menu");
        await settle();
        check.mockClear();

        presenter.setIdentifier("");
        await settle();

        expect(presenter.vm.identifierFeedback).toEqual({ note: undefined, validation: undefined });
        expect(check).not.toHaveBeenCalled();
    });

    it("shows its note when the check fails", async () => {
        const { presenter } = setup({
            check: async () => Result.fail(new DomainError({ message: "Network down" }))
        });
        presenter.open();
        presenter.setTitle("Menu");

        await settle();

        expect(presenter.vm.identifierFeedback.note).toBe(
            "Couldn't check this identifier. You can still create the menu; it's checked again when you do."
        );
        expect(presenter.vm.canSubmit).toBe(true);
    });

    it("runs one check for the last of two quick edits", async () => {
        const { presenter, check } = setup();
        presenter.open();
        presenter.setTitle("Menu");

        presenter.setIdentifier("first");
        await settle(100);
        presenter.setIdentifier("second");
        await settle();

        expect(check).toHaveBeenCalledTimes(1);
        expect(check).toHaveBeenCalledWith("second");
    });

    it("ignores a slow response for an older identifier", async () => {
        const slow = deferred();
        const { presenter, check } = setup({
            check: slug => (slug === "old" ? slow.promise : Promise.resolve(Result.ok(AVAILABLE)))
        });
        presenter.open();
        presenter.setTitle("Menu");

        presenter.setIdentifier("old");
        await settle();
        expect(check).toHaveBeenCalledWith("old");

        presenter.setIdentifier("new");
        await settle();
        expect(presenter.vm.identifierFeedback.note).toBe("Available");

        slow.resolve({ available: false, takenByTitle: "Old owner" });
        await settle(0);

        expect(presenter.vm.identifier).toBe("new");
        expect(presenter.vm.identifierFeedback.note).toBe("Available");
    });

    it("ignores a response that arrives after the identifier changed but before the next check", async () => {
        const slow = deferred();
        const { presenter } = setup({
            check: slug => (slug === "old" ? slow.promise : Promise.resolve(Result.ok(AVAILABLE)))
        });
        presenter.open();
        presenter.setTitle("Menu");
        presenter.setIdentifier("old");
        await settle();

        presenter.setIdentifier("new");
        slow.resolve({ available: true, takenByTitle: null });
        await settle(0);

        expect(presenter.vm.identifierFeedback.note).toBe("Checking…");
    });

    it("can submit only with a title and an available identifier", async () => {
        const { presenter } = setup();
        presenter.open();
        expect(presenter.vm.canSubmit).toBe(false);

        presenter.setIdentifier("main");
        await settle();
        expect(presenter.vm.identifierFeedback.note).toBe("Available");
        expect(presenter.vm.canSubmit).toBe(false);

        presenter.setTitle("   ");
        expect(presenter.vm.canSubmit).toBe(false);

        presenter.setTitle("Main");
        expect(presenter.vm.canSubmit).toBe(true);
    });

    it("lists only Any language without the languages use case", async () => {
        const { presenter } = setup();
        presenter.open();
        await settle(0);

        expect(presenter.vm.languageSelectOptions).toHaveLength(1);
    });

    it("lists the languages when the languages use case is there", async () => {
        const { presenter } = setup({
            languages: [
                { id: "1", code: "en-US", name: "English" },
                { id: "2", code: "de-DE", name: "German" }
            ]
        });
        presenter.open();
        await settle(0);

        expect(presenter.vm.languageSelectOptions).toHaveLength(3);
        presenter.selectLanguage("de-DE");
        expect(presenter.vm.language).toBe("de-DE");
        presenter.selectLanguage(presenter.vm.languageSelectOptions[0].value);
        expect(presenter.vm.language).toBeNull();
    });

    it("lists no languages when the languages read fails", async () => {
        const { presenter } = setup({ languagesError: "Languages unavailable." });
        presenter.open();
        await settle(0);

        expect(presenter.vm.languageSelectOptions).toHaveLength(1);
        expect(presenter.vm.error).toBeNull();
        presenter.selectLanguage("de-DE");
        expect(presenter.vm.language).toBe("de-DE");
    });

    it("creates the menu, closes and returns the menu id", async () => {
        const { presenter, create } = setup();
        presenter.open();
        presenter.setTitle(" Main menu ");
        presenter.selectLanguage("en-US");
        await settle();

        const menuId = await presenter.submit();

        expect(menuId).toBe("menu-1#0001");
        expect(create).toHaveBeenCalledWith({
            title: "Main menu",
            slug: "main-menu",
            language: "en-US"
        });
        expect(presenter.vm.open).toBe(false);
    });

    it("does not create while the identifier is not available", async () => {
        const { presenter, create } = setup();
        presenter.open();
        presenter.setTitle("Main menu");

        await expect(presenter.submit()).resolves.toBeNull();

        expect(create).not.toHaveBeenCalled();
    });

    it("shows the taken state with the owner when createMenu loses the race", async () => {
        const check = vi
            .fn<(slug: string) => Promise<CheckResult>>()
            .mockResolvedValueOnce(Result.ok(AVAILABLE))
            .mockResolvedValueOnce(Result.ok({ available: false, takenByTitle: "Main menu" }));
        const create = vi.fn(async () => Result.fail(new NavigationMenuSlugTakenError("main")));
        const { presenter } = setup({ check, create });
        presenter.open();
        presenter.setTitle("Main");
        await settle();

        const menuId = await presenter.submit();
        await settle(0);

        expect(menuId).toBeNull();
        expect(check).toHaveBeenCalledTimes(2);
        expect(presenter.vm.open).toBe(true);
        expect(presenter.vm.creating).toBe(false);
        expect(presenter.vm.error).toBeNull();
        expect(presenter.vm.identifierFeedback.validation).toEqual({
            isValid: false,
            message: "Main menu already uses this identifier."
        });
    });

    it("stays open with the error on another create failure", async () => {
        const create = vi.fn(async () => Result.fail(new DomainError({ message: "Boom" })));
        const { presenter } = setup({ create });
        presenter.open();
        presenter.setTitle("Main");
        await settle();

        const menuId = await presenter.submit();

        expect(menuId).toBeNull();
        expect(presenter.vm.open).toBe(true);
        expect(presenter.vm.creating).toBe(false);
        expect(presenter.vm.error).toBe("Boom");
    });

    it("ignores a close while creating and closes once the menu is created", async () => {
        let finish: (menuId: string) => void = () => undefined;
        const create = vi.fn(
            () =>
                new Promise<Result<string, DomainError>>(resolve => {
                    finish = menuId => resolve(Result.ok(menuId));
                })
        );
        const { presenter } = setup({ create });
        presenter.open();
        presenter.setTitle("Main menu");
        await settle();

        const submitted = presenter.submit();
        expect(presenter.vm.creating).toBe(true);

        presenter.close();
        expect(presenter.vm.open).toBe(true);
        expect(presenter.vm.title).toBe("Main menu");
        expect(presenter.vm.creating).toBe(true);

        finish("menu-1#0001");
        await expect(submitted).resolves.toBe("menu-1#0001");
        expect(presenter.vm.open).toBe(false);
        expect(presenter.vm.creating).toBe(false);
    });

    it("clears the pending check on close and resets on the next open", async () => {
        const { presenter, check } = setup();
        presenter.open();
        presenter.setTitle("Main");

        presenter.close();
        await settle();

        expect(check).not.toHaveBeenCalled();
        expect(presenter.vm.open).toBe(false);

        presenter.open();
        expect(presenter.vm.title).toBe("");
        expect(presenter.vm.identifier).toBe("");
    });

    it("gives the language select its options and maps the Any language marker", async () => {
        const { presenter } = setup({
            languages: [{ id: "2", code: "de-DE", name: "German" }]
        });
        presenter.open();
        await settle(0);

        expect(presenter.vm.languageSelectValue).toBe("__any__");
        expect(presenter.vm.languageSelectOptions).toEqual([
            { label: "Any language", value: "__any__" },
            { label: "German (de-DE)", value: "de-DE" }
        ]);
        presenter.selectLanguage("de-DE");
        expect(presenter.vm.language).toBe("de-DE");
        expect(presenter.vm.languageSelectValue).toBe("de-DE");
        presenter.selectLanguage("__any__");
        expect(presenter.vm.language).toBeNull();
        expect(presenter.vm.languageSelectValue).toBe("__any__");
    });

    it("notes a failed identifier check with the create note", async () => {
        const { presenter } = setup({
            check: async () => Result.fail(new DomainError({ message: "Network down" }))
        });
        presenter.open();
        presenter.setIdentifier("main");
        await settle();

        expect(presenter.vm.identifierFeedback).toEqual({
            note: "Couldn't check this identifier. You can still create the menu; it's checked again when you do.",
            validation: undefined
        });
    });

    it("updates the read select options and identifier feedback after the first read", async () => {
        const { presenter } = setup({
            languages: [{ id: "2", code: "de-DE", name: "German" }]
        });
        const seen: string[] = [];
        const notes: Array<string | undefined> = [];
        const stop = autorun(() => {
            seen.push(presenter.vm.languageSelectOptions.map(option => option.value).join(","));
            notes.push(presenter.vm.identifierFeedback.note);
        });
        presenter.open();
        await settle(0);
        presenter.setIdentifier("main");
        await settle();
        stop();

        expect(seen[0]).toBe("__any__");
        expect(seen[seen.length - 1]).toBe("__any__,de-DE");
        expect(notes[notes.length - 1]).toBe("Available");
    });
});
