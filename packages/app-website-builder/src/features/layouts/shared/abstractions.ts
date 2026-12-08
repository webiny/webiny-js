import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { LayoutNotAuthorizedError } from "~/domain/Layout/errors.js";
import type { LayoutNotFoundError } from "~/domain/Layout/errors.js";
import type { DocumentBindings } from "@webiny/website-builder-sdk";
import type { ElementMap } from "@webiny/website-builder-sdk";
import type { WbStatus } from "~/constants.js";
import type { WbIdentity } from "~/types.js";

export interface LayoutProperties {
    title: string;
    // The slug code names the layout by. Source layouts only; older ones may have none.
    slug?: string | null;
    // Language code of the layout; none on a site without languages.
    language?: string | null;
    // Entry id of the source layout; set only on a language version of it.
    sourceLayout?: string | null;
    [key: string]: any;
}

/**
 * One revision of a layout, built in the layout editor. Layouts are versioned like pages: drafts are
 * edited, a published revision is locked, and pages render the published revision.
 *
 * A source layout (no `properties.sourceLayout`) can have one language version per language. Pages
 * reference the source layout's entry id, and are rendered in the version in their language, if published.
 */
export interface Layout {
    // Revision id, e.g. "abc#0001".
    id: string;
    entryId: string;
    status: WbStatus;
    version: number;
    locked: boolean;
    // The published revision of the entry, or `null` if none is published.
    live: { version: number } | null;
    properties: LayoutProperties;
    metadata: Record<string, any>;
    elements: ElementMap;
    bindings: DocumentBindings;
    extensions: Record<string, any>;
    createdOn: string | null;
    savedOn: string | null;
    modifiedOn: string | null;
    createdBy: WbIdentity | null;
    savedBy: WbIdentity | null;
}

export interface CreateLayoutData {
    title: string;
    // Must be free; left out, the API makes one from the title.
    slug?: string;
    // Leave out (or `null`) on a site without languages.
    language?: string | null;
}

export interface UpdateLayoutData {
    properties?: Partial<LayoutProperties>;
    metadata?: Record<string, any>;
    elements?: Layout["elements"];
    bindings?: Layout["bindings"];
    extensions?: Record<string, any>;
}

export interface LayoutSettings {
    // Entry id of the source layout new pages get, or `null`.
    defaultLayout: string | null;
}

export interface LayoutUsedByModel {
    modelId: string;
    name: string;
}

// What renders with a layout: it can't be unpublished or deleted while anything does.
export interface LayoutUsage {
    pages: number;
    isDefault: boolean;
    // The CMS models whose `layout` setting names the layout's slug.
    models: LayoutUsedByModel[];
}

// Gateway

/**
 * Throws `GatewayError` on any failure, with the API's own code, message and data.
 */
export interface ILayoutsGateway {
    // The latest revision of every layout: source layouts and their language versions.
    list(): Promise<Layout[]>;
    // A revision id, or an entry id for its latest revision. `null` when the API returns no layout.
    get(id: string): Promise<Layout | null>;
    getRevisions(entryId: string): Promise<Layout[]>;
    // The published layout a page in `language` is rendered in, or `null` when there is none.
    getPageLayout(layoutId: string, language: string | null): Promise<Layout | null>;
    getSettings(): Promise<LayoutSettings>;
    // What renders with a layout revision.
    getUsage(id: string): Promise<LayoutUsage>;
    // A new layout starts with the Main content placeholder in it.
    create(data: CreateLayoutData): Promise<Layout>;
    update(id: string, data: UpdateLayoutData): Promise<Layout>;
    publish(id: string): Promise<Layout>;
    unpublish(id: string): Promise<Layout>;
    createRevisionFrom(id: string): Promise<Layout>;
    deleteRevision(id: string): Promise<void>;
    // An entry id. Deleting a source layout also deletes its language versions.
    delete(entryId: string): Promise<void>;
    duplicate(id: string): Promise<Layout>;
    translate(id: string, language: string): Promise<Layout>;
    setDefaultLayout(entryId: string | null): Promise<LayoutSettings>;
}

export const LayoutsGateway = createAbstraction<ILayoutsGateway>("WebsiteBuilder/LayoutsGateway");

export namespace LayoutsGateway {
    export type Interface = ILayoutsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
}

// Repository

/**
 * The errors every layout repository operation can fail with. Other errors the API returns
 * (in use, slug taken, locked, ...) arrive as a `DomainError` with their code: the use cases
 * that expect them list their classes.
 */
export interface ILayoutsRepositoryErrors {
    notFound: LayoutNotFoundError;
    notAuthorized: LayoutNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ILayoutsRepositoryErrors[keyof ILayoutsRepositoryErrors];
type RepositoryReturn<T> = Promise<Result<T, RepositoryError>>;

/**
 * Keeps the listed layouts, the loaded revisions and the layout settings in sync as layouts change.
 * The cache changes only when an operation succeeds.
 */
export interface ILayoutsRepository {
    // The latest revision of every listed layout, observable. Empty until `list()` was called.
    readonly layouts: Layout[];
    readonly loading: boolean;
    // `null` until `getSettings()` was called.
    readonly settings: LayoutSettings | null;
    // The loaded revisions of an entry, newest first, observable.
    getLoadedRevisions(entryId: string): Layout[];
    list(): RepositoryReturn<Layout[]>;
    // Fails with `LayoutNotFoundError` when there is no such layout.
    get(id: string): RepositoryReturn<Layout>;
    getRevisions(entryId: string): RepositoryReturn<Layout[]>;
    // Fails with `LayoutNotFoundError` when no published layout renders the page.
    getPageLayout(layoutId: string, language: string | null): RepositoryReturn<Layout>;
    getSettings(): RepositoryReturn<LayoutSettings>;
    getUsage(id: string): RepositoryReturn<LayoutUsage>;
    create(data: CreateLayoutData): RepositoryReturn<Layout>;
    update(id: string, data: UpdateLayoutData): RepositoryReturn<Layout>;
    publish(id: string): RepositoryReturn<Layout>;
    unpublish(id: string): RepositoryReturn<Layout>;
    createRevisionFrom(id: string): RepositoryReturn<Layout>;
    deleteRevision(id: string): RepositoryReturn<void>;
    delete(entryId: string): RepositoryReturn<void>;
    duplicate(id: string): RepositoryReturn<Layout>;
    translate(id: string, language: string): RepositoryReturn<Layout>;
    setDefaultLayout(entryId: string | null): RepositoryReturn<LayoutSettings>;
}

export const LayoutsRepository = createAbstraction<ILayoutsRepository>(
    "WebsiteBuilder/LayoutsRepository"
);

export namespace LayoutsRepository {
    export type Interface = ILayoutsRepository;
    export type Error = RepositoryError;
    export type Return<T> = RepositoryReturn<T>;
}
