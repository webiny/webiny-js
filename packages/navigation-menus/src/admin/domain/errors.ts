import { BaseError } from "@webiny/feature/admin";

/*
 * Same codes and data as `src/api/domain/errors.ts`. An API error arrives as a `DomainError`: test
 * it with `error.is(code)`.
 */

export class NavigationMenuNotFoundError extends BaseError {
    override readonly code = "NavigationMenus/Menu/NotFound" as const;

    public constructor(id: string) {
        super({ message: `Navigation menu "${id}" was not found.` });
    }
}

export class NavigationMenuNotAuthorizedError extends BaseError {
    override readonly code = "NavigationMenus/Menu/NotAuthorized" as const;

    public constructor() {
        super({ message: "Not authorized!" });
    }
}

export interface NavigationMenuValidationIssue {
    path: string;
    nodeId?: string;
    code: string;
    message: string;
}

export interface NavigationMenuValidationErrorData {
    issues: NavigationMenuValidationIssue[];
}

export class NavigationMenuValidationError extends BaseError<NavigationMenuValidationErrorData> {
    override readonly code = "NavigationMenus/Menu/ValidationError" as const;

    public constructor(message: string, issues: NavigationMenuValidationIssue[] = []) {
        super({ message, data: { issues } });
    }
}

export interface NavigationMenuPersistenceErrorData {
    originalMessage: string;
    originalCode?: string;
    originalData?: unknown;
}

export class NavigationMenuPersistenceError extends BaseError<NavigationMenuPersistenceErrorData> {
    override readonly code = "NavigationMenus/Menu/PersistenceError" as const;

    public constructor(message: string) {
        super({ message, data: { originalMessage: message } });
    }
}

export class NavigationMenuSlugTakenError extends BaseError {
    override readonly code = "NavigationMenus/MenuGroup/SlugTaken" as const;

    public constructor(slug: string) {
        super({ message: `Navigation menu slug "${slug}" is already taken.` });
    }
}

export class NavigationMenuSlugLockedError extends BaseError {
    override readonly code = "NavigationMenus/MenuGroup/SlugLocked" as const;

    public constructor(groupId: string) {
        super({ message: `The slug of navigation menu group "${groupId}" cannot be changed.` });
    }
}

export interface NavigationMenuLanguageTakenErrorData {
    language: string;
    menuId: string;
}

export class NavigationMenuLanguageTakenError extends BaseError<NavigationMenuLanguageTakenErrorData> {
    override readonly code = "NavigationMenus/Menu/LanguageTaken" as const;

    public constructor(language: string, menuId: string) {
        super({
            message: `The menu group already has a menu in the language "${language}".`,
            data: { language, menuId }
        });
    }
}

export class NavigationMenuNotACopyError extends BaseError {
    override readonly code = "NavigationMenus/Menu/NotACopy" as const;

    public constructor(id: string) {
        super({ message: `Navigation menu "${id}" is not a language copy.` });
    }
}

export class NavigationMenuDuplicatingError extends BaseError {
    override readonly code = "NavigationMenus/Menu/Duplicating" as const;

    public constructor(groupId: string) {
        super({ message: `Navigation menu group "${groupId}" is being duplicated.` });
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

    public constructor(data: NavigationMenuStaleErrorData) {
        super({ message: "The navigation menu was changed in the meantime.", data });
    }
}

export class NavigationMenuPublishedRevisionDeleteError extends BaseError {
    override readonly code = "NavigationMenus/MenuRevision/PublishedDelete" as const;

    public constructor(id: string) {
        super({ message: `Navigation menu revision "${id}" is published and cannot be deleted.` });
    }
}

export interface NavigationMenuHasCopiesErrorData {
    copyIds: string[];
}

export class NavigationMenuHasCopiesError extends BaseError<NavigationMenuHasCopiesErrorData> {
    override readonly code = "NavigationMenus/Menu/HasCopies" as const;

    public constructor(id: string, copyIds: string[]) {
        super({
            message: `Navigation menu "${id}" has copies and cannot be deleted.`,
            data: { copyIds }
        });
    }
}

export class NavigationSettingsStaleError extends BaseError {
    override readonly code = "NavigationMenus/Settings/Stale" as const;

    public constructor() {
        super({ message: "The navigation settings were changed by someone else. Reload." });
    }
}
