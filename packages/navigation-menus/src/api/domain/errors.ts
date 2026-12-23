import { BaseError } from "@webiny/feature/api";
import type { ZodError } from "zod";
import { parseZodError } from "@webiny/utils";
import type { MenuLastSave } from "./MenuEditToken.js";

export class NavigationMenuNotFoundError extends BaseError {
    override readonly code = "NavigationMenus/Menu/NotFound" as const;

    constructor(id: string) {
        super({ message: `Navigation menu "${id}" was not found.` });
    }
}

export class NavigationMenuNotAuthorizedError extends BaseError {
    override readonly code = "NavigationMenus/Menu/NotAuthorized" as const;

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
    override readonly code = "NavigationMenus/Menu/ValidationError" as const;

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

interface ErrorWithStorageDetails extends Error {
    code?: string;
    data?: unknown;
}

export class NavigationMenuPersistenceError extends BaseError<NavigationMenuPersistenceErrorData> {
    override readonly code = "NavigationMenus/Menu/PersistenceError" as const;

    constructor(error: Error, data?: NavigationMenuPersistenceErrorData) {
        super({ message: error.message, data: data ?? { originalMessage: error.message } });
    }

    static from(error: unknown): NavigationMenuPersistenceError {
        if (error instanceof Error) {
            const source: ErrorWithStorageDetails = error;
            const data: NavigationMenuPersistenceErrorData = {
                originalMessage: error.message,
                originalCode: source.code,
                originalData: source.data
            };
            const instance = new NavigationMenuPersistenceError(error, data);
            instance.stack = error.stack;
            return instance;
        }

        const cause = new Error(String(error));
        return new NavigationMenuPersistenceError(cause);
    }

    /** The group record of a menu does not exist. */
    static groupMissing(groupId: string, menuId: string): NavigationMenuPersistenceError {
        const error = new Error(`Group "${groupId}" of navigation menu "${menuId}" is missing.`);
        return NavigationMenuPersistenceError.from(error);
    }
}

export class NavigationMenuSlugTakenError extends BaseError {
    override readonly code = "NavigationMenus/MenuGroup/SlugTaken" as const;

    constructor(slug: string) {
        super({ message: `Navigation menu slug "${slug}" is already taken.` });
    }
}

interface NavigationMenuLanguageTakenErrorData {
    language: string;
    menuId: string;
}

export class NavigationMenuLanguageTakenError extends BaseError<NavigationMenuLanguageTakenErrorData> {
    override readonly code = "NavigationMenus/Menu/LanguageTaken" as const;

    constructor(language: string, menuId: string) {
        super({
            message: `The menu group already has a menu in the language "${language}".`,
            data: { language, menuId }
        });
    }
}

export class NavigationMenuNotACopyError extends BaseError {
    override readonly code = "NavigationMenus/Menu/NotACopy" as const;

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
    override readonly code = "NavigationMenus/Menu/Stale" as const;

    constructor(cause: NavigationMenuStaleCause, lastSave?: MenuLastSave) {
        const data: NavigationMenuStaleErrorData = { cause };
        if (lastSave) {
            data.savedBy = lastSave.savedBy;
            data.savedOn = lastSave.savedOn;
        }
        super({
            message: "The navigation menu was changed in the meantime.",
            data
        });
    }
}

export class NavigationMenuPublishedRevisionDeleteError extends BaseError {
    override readonly code = "NavigationMenus/MenuRevision/PublishedDelete" as const;

    constructor(id: string) {
        super({ message: `Navigation menu revision "${id}" is published and cannot be deleted.` });
    }
}

interface NavigationMenuHasCopiesErrorData {
    copyIds: string[];
}

export class NavigationMenuHasCopiesError extends BaseError<NavigationMenuHasCopiesErrorData> {
    override readonly code = "NavigationMenus/Menu/HasCopies" as const;

    constructor(id: string, copyIds: string[]) {
        super({
            message: `Navigation menu "${id}" has copies and cannot be deleted.`,
            data: { copyIds }
        });
    }
}

export class NavigationMenuSlugLockedError extends BaseError {
    override readonly code = "NavigationMenus/MenuGroup/SlugLocked" as const;

    constructor(groupId: string) {
        super({ message: `The slug of navigation menu group "${groupId}" cannot be changed.` });
    }
}

export class NavigationMenuDuplicatingError extends BaseError {
    override readonly code = "NavigationMenus/Menu/Duplicating" as const;

    constructor(groupId: string) {
        super({ message: `Navigation menu group "${groupId}" is being duplicated.` });
    }
}

export class NavigationSettingsStaleError extends BaseError {
    override readonly code = "NavigationMenus/Settings/Stale" as const;

    constructor() {
        super({ message: "The navigation settings were changed by someone else. Reload." });
    }
}

export interface NavigationMenuChangedLatest {
    latestRevisionId: string;
    savedOn: string;
    systemStamp: string | null;
    savedBy: string | null;
}

interface NavigationMenuChangedErrorData {
    menuId: string;
    latest: NavigationMenuChangedLatest | null;
}

export class NavigationMenuChangedError extends BaseError<NavigationMenuChangedErrorData> {
    override readonly code = "NavigationMenus/Menu/Changed" as const;

    constructor(menuId: string, latest: NavigationMenuChangedLatest | null) {
        super({
            message: `Navigation menu "${menuId}" was changed while the write was prepared.`,
            data: { menuId, latest }
        });
    }
}
