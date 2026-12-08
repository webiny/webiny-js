import type * as CSS from "csstype";
import type { BindingsApi } from "~/BindingsApi.js";
import type { ShorthandCssProperties } from "./types/ShorthandCssProperties.js";
import type { InputFactory } from "~/createInput.js";
import type { Breakpoint } from "~/types/WebsiteBuilderTheme.js";
import type { ActiveExperiment } from "~/experiments/types.js";
import type { VariantContent } from "~/experiments/types.js";
export type { WebsiteBuilderTheme, Breakpoint } from "./types/WebsiteBuilderTheme.js";

type CSSProperties = CSS.Properties<string | number>;

export type ElementMap = Record<string, DocumentElement>;

export type DocumentState = Record<string, any>;

export type DocumentMetadata = Record<string, any>;

export type InputValueBinding<T = any> = ValueBinding<T> & {
    id: string;
    type: string;
    translatable?: boolean;
    list?: boolean;
};

export type StyleValueBinding<T = any> = ValueBinding<T>;

export type ValueBinding<T = any> = {
    static?: T;
    expression?: string;
};

export type RepeatValueBinding = {
    expression: string;
};

export type CssProperties = Omit<CSSProperties, ShorthandCssProperties>;

export type DocumentElementStyleBindings = Partial<{
    [K in keyof CssProperties]: StyleValueBinding<CssProperties[K]>;
}>;

export type DocumentElementInputBindings = {
    [inputName: string]: InputValueBinding;
};

export type DocumentElementBindings = {
    $repeat?: RepeatValueBinding;
    inputs?: DocumentElementInputBindings;
    styles?: DocumentElementStyleBindings;
    metadata?: Record<string, any>;
    overrides?: {
        [key: string]: {
            inputs?: DocumentElementInputBindings;
            styles?: DocumentElementStyleBindings;
        };
    };
};

export type DocumentBindings = {
    [elementId: string]: DocumentElementBindings;
};

export type ResolvedComponent<TComponent = any> = {
    component: TComponent;
    inputs: Record<string, any>;
    manifest: ComponentManifest;
    styles: SerializableCSSStyleDeclaration;
};

export type ResolvedElement = {
    id: string;
    inputs: Record<string, any>;
    styles: SerializableCSSStyleDeclaration;
};

export type Component = {
    component: any;
    manifest: ComponentManifest;
};

export type ComponentBlueprint<TComponent = any, TManifest = any> = {
    component: TComponent;
    manifest: TManifest;
};

export type ComponentGroupItem = {
    // Name of the component.
    name: string;
    // Optionally, define an exact element to insert.
    item?: DocumentElementTemplate;
};

export type SerializedComponentGroup = ComponentGroup & {
    filter?: string;
};

export type ComponentGroupFilterContext = {
    document: EditorDocument;
};

export type ComponentGroup = {
    name: string;
    label: string;
    description?: string;
    icon?: string;
    filter?: (component: ComponentManifest, context: ComponentGroupFilterContext) => boolean;
};

export type ResponsiveStyles = {
    [key: string]: SerializableCSSStyleDeclaration;
};

export type ConstraintElementContext = {
    /** Component name (e.g., "FunnelBuilder/Step") */
    name: string;
    /** Component tags */
    tags: string[];

    /** Get the parent element context. undefined for root. */
    getParent(): ConstraintElementContext | undefined;

    /** Index of this element among siblings in the same parent slot. -1 if not in a list slot. */
    childIndex(): number;
    /** Total siblings in the same parent slot. -1 if not in a list slot. */
    childCount(): number;
    /** True if this element is the last among siblings in its parent slot. */
    isLastChild(): boolean;
    /** True if this element is the first among siblings in its parent slot. */
    isFirstChild(): boolean;
};

export type ConstraintContext = {
    /** The component/element this constraint is about */
    component: ConstraintElementContext;
    /** The direct parent element at the drop target */
    parent: ConstraintElementContext;
    /** The target slot name (e.g., "children", "leftColumn", "rightColumn") */
    slot: string;
    /** True if the direct parent is the given component */
    isChildOf: (componentName: string) => boolean;
    /** True if any ancestor (including parent) is the given component */
    isDescendantOf: (componentName: string) => boolean;
    /** Find the nearest ancestor matching a component name */
    getAncestor: (componentName: string) => ConstraintElementContext | undefined;
    /** True if the component being placed has the given tag */
    hasTag: (tag: string) => boolean;
    /** Number of items currently in the target slot */
    slotChildCount: () => number;
    /** Count instances of a component type in the entire document */
    countInstances: (componentName: string) => number;
    /** True if the component has any descendant element carrying the given tag */
    hasDescendantWithTag: (tag: string) => boolean;
    /** Returns the resolved inputs of the nearest ancestor matching componentName, or undefined */
    getAncestorInputs: (componentName: string) => Record<string, any> | undefined;
    /** Returns the resolved inputs of the element this constraint is evaluating */
    getElementInputs: () => Record<string, any>;
    /** Debug logger — safe to call inside serialized constraints */
    log: (...args: any[]) => void;
    /** Block placement with an error message shown to the user */
    block: (message: string) => never;
};

/**
 * A constraint function. Call `ctx.block("message")` to block placement.
 * Returning without blocking means the constraint passes.
 */
export type ComponentConstraint = (ctx: ConstraintContext) => void;

// Flow-control symbols
export type Stop = symbol;
export type Continue = symbol;
export type HandlerResult = void | Stop | Continue;

export type OnChangeAction = "create" | "update" | "delete";

export type OnChangeElementContext = {
    id: string;
    component: ComponentManifest;
    inputs: Record<string, any>;
};

export type ManifestAncestorContext = {
    id: string;
    component: ComponentManifest;
    inputs: Record<string, any>;
    updateInputs: (cb: (inputs: Record<string, any>) => void) => void;
    getElement: (id: string) => OnChangeElementContext | undefined;
};

export type ComponentChangeContext<TInputs = Record<string, any>> = {
    action: OnChangeAction;
    id: string;
    component: ComponentManifest;
    inputs: TInputs;
    styles: Record<string, any>;
    getAncestor: (componentName: string) => ManifestAncestorContext | undefined;
    getElement: (id: string) => OnChangeElementContext | undefined;
    createElement: (params: any) => any;
    executeCommand: <T = unknown>(command: string, payload?: T) => void;
    breakpoint: string;
    log: (...args: any[]) => void;
    stop: () => Stop;
    continue: () => Continue;
};

export type DescendantChangeContext<
    TInputs = Record<string, any>,
    TDescendantInputs = Record<string, any>
> = {
    action: OnChangeAction;
    descendant: {
        component: ComponentManifest;
        id: string;
        inputs: TDescendantInputs;
        updateInputs: (cb: (inputs: TDescendantInputs) => void) => void;
    };
    inputs: TInputs;
    updateInputs: (cb: (inputs: TInputs) => void) => void;
    getElement: (id: string) => OnChangeElementContext | undefined;
    executeCommand: <T = unknown>(command: string, payload?: T) => void;
    breakpoint: string;
    log: (...args: any[]) => void;
    stop: () => Stop;
    continue: () => Continue;
};

export type ComponentChangeHandler<TInputs = Record<string, any>> = (
    ctx: ComponentChangeContext<TInputs>
) => HandlerResult;

export type DescendantChangeHandler<
    TInputs = Record<string, any>,
    TDescendantInputs = Record<string, any>
> = (ctx: DescendantChangeContext<TInputs, TDescendantInputs>) => HandlerResult;

export type ComponentManifest = {
    name: string;
    group?: string;
    label?: string;
    aiContext?: string;
    useInAiContentGeneration?: boolean;
    image?: string;
    inputs: ComponentInput[];
    canDrag?: boolean;
    canDelete?: boolean | ComponentConstraint;
    acceptsChildren?: boolean;
    hideFromToolbar?: boolean;
    /**
     * A global component has exactly one instance per site, stored outside of pages.
     * The frontend layout decides where it renders, via `<GlobalComponent>`.
     */
    global?: boolean;
    hideStyleSettings?: string[];
    autoApplyStyles?: boolean;
    applyDefaultStyles?: boolean;
    tags: string[];
    constraints?: ComponentConstraint[];
    descendantConstraints?: ComponentConstraint[];
    onChange?: ComponentChangeHandler | ComponentChangeHandler[];
    onDescendantChange?: DescendantChangeHandler | DescendantChangeHandler[];
    defaults?: {
        inputs?: Record<string, any>;
        styles?: SerializableCSSStyleDeclaration;
        overrides?: {
            [breakpoint: string]: {
                inputs?: Record<string, any>;
                styles?: SerializableCSSStyleDeclaration;
            };
        };
    };
};

export type DocumentElementTemplate = Omit<DocumentElement, "id">;

export type ElementComponent = {
    name: string;
};

export type DocumentElement = {
    type: "Webiny/Element";
    id: string;
    component: ElementComponent;
    parent?: {
        id: string;
        slot: string;
    };
    styles?: ResponsiveStyles;
};

export type SerializableCSSStyleDeclaration = {
    [K in keyof CssProperties]?: CssProperties[K];
};

export type DocumentCache = Record<string, unknown>;

export type Document = {
    id: string;
    state: DocumentState;
    version: number;
    properties: Record<string, any>;
    extensions: Record<string, any>;
    metadata: DocumentMetadata;
    bindings: DocumentBindings;
    elements: ElementMap;
    // The layout a page is rendered in, built in the layout editor (see `PageLayout`).
    layout?: PageLayout | null;
    // In the layout editor: a page picked to preview the layout with, rendered as its page content.
    previewPage?: PreviewPage | null;
    __cache?: DocumentCache;
};

/**
 * A page shown inside a layout in the layout editor, in place of its page content placeholder.
 * It's only shown: it's never saved with the layout.
 */
export type PreviewPage = Pick<Document, "id" | "properties" | "elements" | "bindings">;

/**
 * A page layout built in the layout editor: elements placed around one `Webiny/LayoutContent` element
 * (main content), where the page renders its own content, and any `Webiny/NamedContent` areas. Global components are placed in it like on a page, by placement
 * elements: their instances (`$global:{name}`) come with the page. Its bindings may also hold overrides of
 * global components, under their element ids.
 */
export type PageLayout = Pick<Document, "elements" | "bindings"> & {
    id: string;
    entryId?: string;
    properties?: Record<string, any>;
};

/**
 * Elements and bindings of global components, keyed `$global:{componentName}` (plus anything nested inside).
 * Pages are delivered with the stored global components merged into their own elements and bindings.
 */
export type GlobalDocument = Pick<Document, "elements" | "bindings">;

/**
 * The stored instance of one global component in one language. Each global component is stored as its
 * own record per language.
 */
export type GlobalComponentRecord = GlobalDocument & {
    name: string;
    // Code of the language the record holds the global in, or "default" for documents without a language.
    language: string;
};

export type PublicPage = Pick<
    Page,
    | "id"
    | "version"
    | "properties"
    | "bindings"
    | "elements"
    | "extensions"
    | "metadata"
    | "state"
    | "layout"
> & {
    languagePaths: Record<string, string>;
};

/**
 * A layout delivered by slug, for content code renders in it (e.g. a CMS entry): composed like a page with no
 * content of its own. `elements` and `bindings` hold the instances of the global components, in the requested
 * language, and `layout` is the layout itself, whose Main content is where the content goes.
 */
export type PublicLayout = Pick<Document, "elements" | "bindings"> & {
    layout: PageLayout;
};

export interface GetLayoutParams {
    // The layout's slug, e.g. a CMS model's `layout` setting.
    slug: string;
    // The language of the content: the layout's published version in it, or else the source layout.
    language?: string | null;
}

export type PublicRedirect = {
    id: string;
    from: string;
    to: string;
    permanent: boolean;
};

export type EditorPage = EditorDocument & Pick<Page, "properties" | "status" | "location">;

export interface EditorOptions {
    isReadOnly?: boolean;
}
export type EditorDocument = Document;

export type Page = Document & {
    id: string;
    status: string;
    version: number;
    location: {
        folderId: string;
    };
    properties: {
        title: string;
        snippet: string;
        image: {
            id: string;
            name: string;
            size: number;
            mimeType: string;
            src: string;
            width: number;
            height: number;
        };
        path: string;
        language?: string;
        sourcePage?: string;
        // The id of the layout the page is rendered in, picked in the page settings. Without one, the
        // frontend renders the page in its own layout.
        layout?: string | null;
        tags: string[];
        seo: {
            title: string;
            description: string;
            metaTags: Array<{ name: string; content: string }>;
            canonicalUrl: string;
            noIndex: boolean;
            noFollow: boolean;
            structuredSchema: string;
        };
        social: {
            title: string;
            description: string;
            image: {
                id: string;
                name: string;
                size: number;
                mimeType: string;
                src: string;
                width: number;
                height: number;
            };
            metaTags: Array<{ property: string; content: string }>;
        };
    };
    extensions: Record<string, any>;
    metadata: DocumentMetadata;
};

export type Box = {
    depth: number;
    parentId: string;
    parentSlot: string;
    parentIndex: number;
    width: number;
    height: number;
    top: number;
    left: number;
};

export type ElementBoxData = Box & {
    type: "element";
};

export type ElementSlotBoxData = Box & {
    type: "element-slot";
};

export type BoxData = ElementBoxData | ElementSlotBoxData;

export type EditorViewportInfo = PreviewViewportInfo & {
    top: number;
    left: number;
    // Current breakpoint name
    breakpoint: string;
    breakpoints: Breakpoint[];
};

export type PreviewViewportInfo = {
    // Viewport width (only the visible part)
    width: number;
    // Viewport height (only the visible part)
    height: number;
    // Full iframe width
    scrollWidth: number;
    // Full iframe height
    scrollHeight: number;
    // Iframe horizontal scroll offset
    scrollX: number;
    // Iframe vertical scroll offest
    scrollY: number;
};

export type BoxesData = Record<string, BoxData>;

export type EditorViewportData = {
    boxes: BoxesData;
    viewport: EditorViewportInfo;
};

export type PreviewViewportData = {
    boxes: BoxesData;
    viewport: PreviewViewportInfo;
    // Ids of the page root and the global components, in the order the frontend layout renders them.
    layout: string[];
};

export type ApiOptions = Record<string, any>;

export type GetPageOptions = ApiOptions;

export interface ListPagesOptions {
    where?: Record<string, any>;
    limit?: number;
    after?: string;
    sort?: string[];
    search?: string;
}

export interface ListPagesMeta {
    hasMoreItems: boolean;
    totalCount: number;
    cursor: string | null;
}

export interface ListPagesResult {
    data: Array<Omit<PublicPage, "elements" | "bindings">>;
    meta: ListPagesMeta;
}

export interface IDataProvider {
    getPageByPath(path: string, options?: GetPageOptions): Promise<PublicPage | null>;
    getPageById(id: string, options?: GetPageOptions): Promise<PublicPage | null>;
    // The published layout with the slug, or `null` when none is published.
    getLayoutBySlug(params: GetLayoutParams): Promise<PublicLayout | null>;
    listPages(options?: ListPagesOptions): Promise<ListPagesResult>;
    getPageExperiment(path: string): Promise<ActiveExperiment | null>;
    getVariantContent(variantId: string): Promise<VariantContent | null>;
    getExperimentPaused(experimentId: string): Promise<boolean>;
}

export interface IEnvironment {
    isClient(): boolean;
    isServer(): boolean;
    isPreview(): boolean;
}

export interface IContentSdk {
    getPage(path: string): Promise<PublicPage | null>;
    getLayout(params: GetLayoutParams): Promise<PublicLayout | null>;
    listPages(options?: ListPagesOptions): Promise<ListPagesResult>;
}

// Input types

// inputTypes.ts
/**
 * An input's renderer with settings for it. The settings belong to the named renderer: Webiny passes
 * them to it untouched (`ElementInputRendererProps.settings`) and never reads them itself. `name` is
 * required, so an input factory that spreads the author's input over its default renderer can't end
 * up with settings and no renderer.
 */
export type InputRendererConfig = {
    name: string;
    settings?: Record<string, any>;
};

/**
 * The renderer as the editor resolves it (`InputAstNode.renderer`): always an object, `name` is `""`
 * when the input names no renderer, `settings` is `{}` when it has none.
 */
export type ResolvedInputRenderer = {
    name: string;
    settings: Record<string, any>;
};

export type BaseInput<T = any> = {
    name: string;
    type: string;
    onChange?: (
        bindings: ReturnType<BindingsApi["getPublicApi"]>,
        context: { breakpoint: string }
    ) => void;
    label?: string;
    description?: string;
    helperText?: string;
    defaultValue?: T;
    responsive?: boolean;
    required?: boolean;
    hideFromUi?: boolean;
    /**
     * The editor's renderer for this input: its name, or `{ name, settings }` to give the renderer
     * settings (e.g. `{ name: "Webiny/Textarea", settings: { maxLength: 54 } }`).
     */
    renderer?: string | InputRendererConfig;
    list?: boolean;
    translatable?: boolean;
};

// Discriminated union per input type
export type TextInput = BaseInput<string> & {
    type: "text";
};

export type SlotInput = BaseInput<any> & {
    type: "slot";
    components?: string[];
};

export type TagsInput = BaseInput<string[]> & {
    type: "text";
};

export type LongTextInput = BaseInput<string> & {
    type: "longText";
};

export type NumberInput = BaseInput<number> & {
    type: "number";
    minValue?: number;
};

export type BooleanInput = BaseInput<boolean> & {
    type: "boolean";
};

export type ColorInput = BaseInput<string> & {
    type: "color";
};

export type FileInput = BaseInput<string> & {
    type: "file";
    allowedFileTypes: string[];
};

export type DateTimeInput = BaseInput<string> & {
    type: "datetime";
};

export type LexicalInput = BaseInput<string> & {
    type: "lexical";
};

export type SelectInput = BaseInput<string> & {
    type: "select";
    options: { label: string; value: string }[];
    showResetAction?: boolean;
};

/**
 * A radio option. `image` is a URL or a data URI, for renderers that draw options as pictures.
 * `inputs` are shown while the option is selected. When any option has `inputs`, the radio is
 * stored as an object: `<radio>/value` holds the selected option, and the options' inputs are its
 * other children, merged by name (see `ComponentManifestToAstConverter`).
 */
export type RadioOption = {
    value: string;
    label?: string;
    description?: string;
    image?: string;
    inputs?: ComponentInput[];
};

export type RadioInput = BaseInput<string> & {
    type: "radio";
    options: RadioOption[];
};

export interface ContentEntryReference {
    id: string;
    modelId: string;
}

/**
 * Query-mode configuration, declared by the component author. The editor then
 * builds a query within these bounds (see `ContentEntryQueryValue`).
 */
/**
 * A field the editor may sort by: a bare read-API sort key, or a key paired with
 * a display label shown in the editor.
 */
export type ContentEntrySortField = string | { field: string; label?: string };

export interface ContentEntryQueryConfig {
    /**
     * Fields the editor may sort by (one at a time). Each `field` is a CMS read-API
     * sort key — value fields as `values_<fieldId>` (e.g. `values_title`), meta
     * fields bare (e.g. `createdOn`). Provide a `label` for a friendlier UI; a bare
     * string uses the key as its label.
     */
    sort?: { fields: ContentEntrySortField[] };
    /** Editor-configurable result limit, with an optional default and hard cap. */
    limit?: { default?: number; max?: number };
    /** Show a free-text search box (matches fullTextSearch-enabled fields). */
    search?: boolean;
    /** Enable "load more" pagination in the rendered component. */
    pagination?: boolean;
}

/**
 * The value stored for a query-mode input: the editor's chosen query.
 * `modelId` identifies the CMS model so the frontend SDK can resolve the
 * query without component manifests.
 */
export interface ContentEntryQueryValue {
    modelId: string;
    sort?: { field: string; order: "asc" | "desc" };
    limit?: number;
    search?: string;
}

export type ContentEntryInput = BaseInput<
    ContentEntryReference | ContentEntryReference[] | ContentEntryQueryValue
> & {
    type: "contentEntry";
    /**
     * The content model(s) the editor may pick entries from. Author-fixed.
     */
    models: string[];
    /**
     * "manual" (default): the editor hand-picks entries (stored as references).
     * "query": the editor configures a dynamic query on the fixed model.
     */
    mode?: "manual" | "query";
    /**
     * Query-mode configuration. Only used when `mode` is "query".
     */
    query?: ContentEntryQueryConfig;
    // `list` (single vs. multiple selection) is inherited from BaseInput.
    // The framework always resolves the selection into CMS entries server-side
    // and passes them to the component.
};

export type ObjectInput = BaseInput<Record<string, any>> & {
    type: "object";
    fields: ComponentInput[];
};

export type CustomInput = BaseInput<any> & {
    type: string;
    fields: ComponentInput[];
};

// Union of all input types
export type ComponentInput =
    | TextInput
    | LongTextInput
    | NumberInput
    | BooleanInput
    | ColorInput
    | FileInput
    | DateTimeInput
    | LexicalInput
    | SelectInput
    | RadioInput
    | TagsInput
    | ObjectInput
    | SlotInput
    | ContentEntryInput
    | CustomInput;

export type ManifestInputsArray<
    TInputs,
    TAllowChildren extends boolean
> = TAllowChildren extends true
    ? {
          [K in Exclude<keyof TInputs, "children">]: InputFactory<K & string>;
      }[Exclude<keyof TInputs, "children">][]
    : {
          [K in keyof TInputs]: InputFactory<K & string>;
      }[keyof TInputs][];

export type ManifestInputsObject<
    TInputs,
    TAllowChildren extends boolean
> = TAllowChildren extends true
    ? { [K in Exclude<keyof TInputs, "children">]: InputFactory<K & string> }
    : { [K in keyof TInputs]: InputFactory<K & string> };

export type ComponentManifestInput<TInputs> =
    | (Omit<
          ComponentManifest,
          "inputs" | "acceptsChildren" | "tags" | "onChange" | "onDescendantChange"
      > & {
          acceptsChildren: true;
          tags?: string[];
          inputs?: ManifestInputsArray<TInputs, true> | ManifestInputsObject<TInputs, true>;
          onChange?: ComponentChangeHandler<TInputs> | ComponentChangeHandler<TInputs>[];
          onDescendantChange?:
              | DescendantChangeHandler<TInputs>
              | DescendantChangeHandler<TInputs>[];
      })
    | (Omit<
          ComponentManifest,
          "inputs" | "acceptsChildren" | "tags" | "onChange" | "onDescendantChange"
      > & {
          acceptsChildren?: false;
          tags?: string[];
          inputs: ManifestInputsArray<TInputs, false> | ManifestInputsObject<TInputs, false>;
          onChange?: ComponentChangeHandler<TInputs> | ComponentChangeHandler<TInputs>[];
          onDescendantChange?:
              | DescendantChangeHandler<TInputs>
              | DescendantChangeHandler<TInputs>[];
      });
