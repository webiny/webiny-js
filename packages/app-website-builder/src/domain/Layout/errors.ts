import { BaseError } from "@webiny/feature/admin";

/*
 * Layout errors, with the same codes as api-website-builder's layout errors. An error the API
 * returns arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class LayoutNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "WebsiteBuilder/Layout/NotFound" as const;

    public constructor(id: string) {
        super({
            message: `Layout "${id}" was not found!`,
            data: { id }
        });
    }
}

export class LayoutNotAuthorizedError extends BaseError {
    override readonly code = "WebsiteBuilder/Layout/NotAuthorized" as const;

    public constructor() {
        super({ message: "Not authorized!" });
    }
}

export class LayoutValidationError extends BaseError {
    override readonly code = "WebsiteBuilder/Layout/ValidationError" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export class LayoutLockedError extends BaseError<{ id: string }> {
    override readonly code = "WebsiteBuilder/Layout/Locked" as const;

    public constructor(id: string) {
        super({
            message: `Layout revision "${id}" is locked: create a new revision to change it.`,
            data: { id }
        });
    }
}

export class LayoutTranslationError extends BaseError<{ id: string; language: string }> {
    override readonly code = "WebsiteBuilder/Layout/TranslationError" as const;

    public constructor(params: { id: string; language: string; message: string }) {
        super({
            message: params.message,
            data: { id: params.id, language: params.language }
        });
    }
}

export interface LayoutSlugTakenErrorData {
    slug: string;
    // The entry id and title of the source layout that has the slug.
    layoutId: string;
    title: string;
}

export class LayoutSlugTakenError extends BaseError<LayoutSlugTakenErrorData> {
    override readonly code = "WebsiteBuilder/Layout/SlugTaken" as const;

    public constructor(data: LayoutSlugTakenErrorData) {
        super({
            message: `This slug is already taken: "${data.slug}" is the slug of the "${data.title}" layout.`,
            data
        });
    }
}

export interface LayoutInUseErrorData {
    // The entry id of the layout.
    id: string;
    // How many pages use the layout.
    pages: number;
    // Whether it's the default layout of new pages.
    isDefault: boolean;
    // The CMS models whose `layout` setting names the layout's slug.
    models?: Array<{ modelId: string; name: string }>;
}

/**
 * The layout can't be unpublished or deleted while anything renders with it.
 * `getLayoutInUseMessage(error.data)` explains why.
 */
export class LayoutInUseError extends BaseError<LayoutInUseErrorData> {
    override readonly code = "WebsiteBuilder/Layout/InUse" as const;

    public constructor(data: LayoutInUseErrorData) {
        super({
            message: `Layout "${data.id}" is in use.`,
            data
        });
    }
}
