import { BaseError } from "@webiny/feature/api";
import type { ZodError } from "zod";
import { parseZodError } from "@webiny/utils";
import type { MenuLastSave } from "./MenuEditToken.js";

export class NavigationMenuNotFoundError extends BaseError {
    override readonly code = "NAVIGATION_MENU_NOT_FOUND" as const;

    constructor(id: string) {
        super({ message: `Navigation menu "${id}" was not found.` });
    }
}

export class NavigationMenuNotAuthorizedError extends BaseError {
    override readonly code = "NAVIGATION_MENU_NOT_AUTHORIZED" as const;

    constructor() {
        super({ message: "Not authorized!" });
    }
}

export interface NavigationMenuValidationIssue {
    path: string;
    nodeId?: string;
    code: string;
    message: string;
}

interface NavigationMenuValidationErrorData {
    issues: NavigationMenuValidationIssue[];
}

export class NavigationMenuValidationError extends BaseError<NavigationMenuValidationErrorData> {
    override readonly code = "NAVIGATION_MENU_VALIDATION_ERROR" as const;

    constructor(error: NavigationMenuValidationIssue[] | ZodError | string) {
        if (typeof error === "string") {
            super({
                message: error,
                data: { issues: [{ path: "", code: "invalid", message: error }] }
            });
        } else if (Array.isArray(error)) {
            super({ message: "Validation failed.", data: { issues: error } });
        } else {
            const issues: NavigationMenuValidationIssue[] = parseZodError(error).map(issue => ({
                path: issue.field,
                code: issue.code,
                message: issue.message
            }));
            super({ message: "Validation failed.", data: { issues } });
        }
    }
}

interface NavigationMenuPersistenceErrorData {
    originalMessage: string;
    originalCode?: string;
    originalData?: unknown;
}

export class NavigationMenuPersistenceError extends BaseError<NavigationMenuPersistenceErrorData> {
    override readonly code = "NAVIGATION_MENU_PERSISTENCE_ERROR" as const;

    constructor(error: Error) {
        super({ message: error.message, data: { originalMessage: error.message } });
    }

    static from(error: unknown): NavigationMenuPersistenceError {
        if (error instanceof Error) {
            const instance = new NavigationMenuPersistenceError(error);
            const data: NavigationMenuPersistenceErrorData = {
                originalMessage: error.message,
                originalCode: (error as any).code,
                originalData: (error as any).data
            };
            (instance as any).data = data;
            instance.stack = error.stack;
            return instance;
        }

        return new NavigationMenuPersistenceError(new Error(String(error)));
    }
}

export class NavigationMenuSlugTakenError extends BaseError {
    override readonly code = "NAVIGATION_MENU_SLUG_TAKEN" as const;

    constructor(slug: string) {
        super({ message: `Navigation menu slug "${slug}" is already taken.` });
    }
}

interface NavigationMenuLanguageTakenErrorData {
    language: string;
    menuId: string;
}

export class NavigationMenuLanguageTakenError extends BaseError<NavigationMenuLanguageTakenErrorData> {
    override readonly code = "NAVIGATION_MENU_LANGUAGE_TAKEN" as const;

    constructor(language: string, menuId: string) {
        super({
            message: `The menu group already has a menu in the language "${language}".`,
            data: { language, menuId }
        });
    }
}

export class NavigationMenuNotACopyError extends BaseError {
    override readonly code = "NAVIGATION_MENU_NOT_A_COPY" as const;

    constructor(id: string) {
        super({ message: `Navigation menu "${id}" is not a language copy.` });
    }
}

export type NavigationMenuStaleCause = "sync" | "editor" | "publish";

export interface NavigationMenuStaleErrorData {
    cause: NavigationMenuStaleCause;
    savedBy?: string | null;
    savedOn?: string;
}

export class NavigationMenuStaleError extends BaseError<NavigationMenuStaleErrorData> {
    override readonly code = "NAVIGATION_MENU_STALE" as const;

    constructor(cause: NavigationMenuStaleCause, lastSave?: MenuLastSave) {
        super({
            message: "The navigation menu was changed in the meantime.",
            data: lastSave
                ? { cause, savedBy: lastSave.savedBy, savedOn: lastSave.savedOn }
                : { cause }
        });
    }
}

export class NavigationMenuPublishedRevisionDeleteError extends BaseError {
    override readonly code = "NAVIGATION_MENU_PUBLISHED_REVISION_DELETE" as const;

    constructor(id: string) {
        super({ message: `Navigation menu revision "${id}" is published and cannot be deleted.` });
    }
}

interface NavigationMenuHasCopiesErrorData {
    copyIds: string[];
}

export class NavigationMenuHasCopiesError extends BaseError<NavigationMenuHasCopiesErrorData> {
    override readonly code = "NAVIGATION_MENU_HAS_COPIES" as const;

    constructor(id: string, copyIds: string[]) {
        super({
            message: `Navigation menu "${id}" has copies and cannot be deleted.`,
            data: { copyIds }
        });
    }
}

export class NavigationMenuSlugLockedError extends BaseError {
    override readonly code = "NAVIGATION_MENU_SLUG_LOCKED" as const;

    constructor(groupId: string) {
        super({ message: `The slug of navigation menu group "${groupId}" cannot be changed.` });
    }
}

export class NavigationMenuDuplicatingError extends BaseError {
    override readonly code = "NAVIGATION_MENU_DUPLICATING" as const;

    constructor(groupId: string) {
        super({
            message: `Navigation menu group "${groupId}" is being duplicated, its slug cannot be changed.`
        });
    }
}

export class NavigationSettingsStaleError extends BaseError {
    override readonly code = "NAVIGATION_SETTINGS_STALE" as const;

    constructor() {
        super({ message: "The navigation settings were changed by someone else. Reload." });
    }
}

interface NavigationMenuChangedErrorData {
    menuId: string;
}

/** A system write was computed from a revision that is no longer the latest one. Internal. */
export class NavigationMenuChangedError extends BaseError<NavigationMenuChangedErrorData> {
    override readonly code = "NAVIGATION_MENU_CHANGED" as const;

    constructor(menuId: string) {
        super({
            message: `Navigation menu "${menuId}" was changed while the system write was prepared.`,
            data: { menuId }
        });
    }
}
