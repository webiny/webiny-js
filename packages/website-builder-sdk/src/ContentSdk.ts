import type { Component } from "~/types.js";
import type { Document } from "~/types.js";
import type { GetLayoutParams } from "~/types.js";
import type { IContentSdk } from "~/types.js";
import type { IDataProvider } from "~/types.js";
import type { ListPagesOptions } from "~/types.js";
import type { ListPagesResult } from "~/types.js";
import type { PublicLayout } from "~/types.js";
import type { PublicPage } from "~/types.js";
import type { PublicRedirect } from "~/types.js";
import type { ResolvedComponent } from "~/types.js";
import type { ActiveExperiment } from "~/experiments/types.js";
import type { VariantContent } from "~/experiments/types.js";
import { getPageWithExperiment } from "~/experiments/render.js";
import { type ExperimentRenderResult } from "~/experiments/render.js";
import { type GetPageWithExperimentOptions } from "~/experiments/render.js";
import { environment } from "./Environment.js";
import { LiveSdk } from "./LiveSdk.js";
import { EditingSdk } from "./EditingSdk.js";
import { ComponentResolver } from "~/ComponentResolver.js";
import { type ResolveElementParams } from "~/ComponentResolver.js";
import { PreviewSdk } from "./PreviewSdk.js";
import type { ComponentRegistry } from "~/ComponentRegistry.js";
import { componentRegistry } from "~/ComponentRegistry.js";
import type { ContentEntryCache } from "~/contentEntry/ContentEntryCache.js";
import { contentEntryCache } from "~/contentEntry/ContentEntryCache.js";
import type { DocumentStoreManager } from "~/DocumentStoreManager.js";
import { documentStoreManager } from "~/DocumentStoreManager.js";
import { ApiClient } from "~/dataProviders/ApiClient.js";
import { DefaultDataProvider } from "~/dataProviders/DefaultDataProvider.js";
import type { WebsiteBuilderThemeInput } from "./types/WebsiteBuilderTheme.js";
import { Theme } from "./Theme.js";
import { viewportManager } from "./ViewportManager.js";
import type { IRedirects } from "~/IRedirects.js";
import { RedirectsProvider } from "~/dataProviders/RedirectsProvider.js";
import type { HeadersProvider } from "~/headersProvider.js";
import type { HeadersConfig } from "@webiny/sdk";
import type { ContentEntryLoader } from "~/contentEntry/resolveContentEntry.js";
import type { ComponentLoader } from "~/componentLoader/ComponentLoader.js";
import type { ComponentLoaderFactory } from "~/componentLoader/ComponentLoader.js";
import type { ComponentLoaderFactoryParams } from "~/componentLoader/ComponentLoader.js";
import { createComponentLoader } from "~/componentLoader/createComponentLoader.js";

export type ApiConfig = {
    apiKey: string;
    apiHost: string;
    apiTenant: string;
    /** Extra headers sent with every API request; a function is called before each request. */
    headers?: HeadersConfig;
};

export type ContentSDKConfig = ApiConfig & {
    preview?: boolean;
    previewParams?: string;
    theme?: WebsiteBuilderThemeInput;
    /**
     * Request headers for server-side preview and experiments. When omitted, the provider set
     * with `setHeadersProvider` is used. Meant for apps that serve requests outside the
     * framework hook; it never carries the tenant.
     */
    headersProvider?: HeadersProvider;
    /**
     * Loads the CMS entries that `contentEntry` inputs reference, for this SDK's content
     * entry cache. Pass one bound to the same tenant as this SDK. When omitted, the cache's
     * loader is left as it is.
     */
    contentEntryLoader?: ContentEntryLoader;
    /**
     * Creates the loader for components a document references but nobody registered. It gets
     * this SDK's API client and API config. When omitted, the default set with
     * `setDefaultComponentLoader` is used, and without one nothing is loaded.
     */
    componentLoader?: ComponentLoaderFactory;
};

/**
 * The state a `ContentSdk` renders with. Each piece defaults to its module-level singleton, so
 * `new ContentSdk()` shares state with `contentSdk`. `createContentClient` passes new instances.
 */
export type ContentSdkState = {
    componentRegistry?: ComponentRegistry;
    contentEntryCache?: ContentEntryCache;
    documentStoreManager?: DocumentStoreManager;
};

class InternalContentSdk implements IContentSdk, IRedirects {
    private activeSdk: IContentSdk;
    private editingSdk: EditingSdk | undefined;
    private redirectsProvider: IRedirects;

    constructor(redirectsProvider: IRedirects, liveSdk: LiveSdk, editingSdk?: EditingSdk) {
        this.redirectsProvider = redirectsProvider;
        this.activeSdk = editingSdk ?? liveSdk;
        this.editingSdk = editingSdk;
    }

    getEditingSdk() {
        return this.editingSdk;
    }

    async getPage(path: string): Promise<PublicPage | null> {
        return this.activeSdk.getPage(path);
    }

    getLayout(params: GetLayoutParams): Promise<PublicLayout | null> {
        return this.activeSdk.getLayout(params);
    }

    listPages(options?: ListPagesOptions): Promise<ListPagesResult> {
        return this.activeSdk.listPages(options);
    }

    getAllRedirects(): Promise<Map<string, PublicRedirect>> {
        return this.redirectsProvider.getAllRedirects();
    }

    getRedirectByPath(path: string): Promise<PublicRedirect | undefined> {
        return this.redirectsProvider.getRedirectByPath(path);
    }
}

/**
 * The config's top-level values that its JSON doesn't capture (functions and class instances), in key order.
 */
function getReferences(config: ContentSDKConfig): unknown[] {
    return Object.keys(config)
        .sort()
        .map(key => (config as Record<string, unknown>)[key])
        .filter(value => {
            if (typeof value === "function") {
                return true;
            }
            if (!value || typeof value !== "object" || Array.isArray(value)) {
                return false;
            }
            const prototype = Object.getPrototypeOf(value);
            return prototype !== Object.prototype && prototype !== null;
        });
}

export class ContentSdk implements IContentSdk, IRedirects {
    protected sdk?: InternalContentSdk;
    private isPreview = false;
    private lastConfig?: { hash: string; references: unknown[] };
    private dataProvider?: IDataProvider;
    private headersProvider?: HeadersProvider;
    private componentLoaderFactory?: ComponentLoaderFactory;
    private componentLoaderParams?: ComponentLoaderFactoryParams;
    private componentLoader?: ComponentLoader;
    private readonly componentRegistry: ComponentRegistry;
    private readonly contentEntryCache: ContentEntryCache;
    private readonly documentStoreManager: DocumentStoreManager;

    constructor(state: ContentSdkState = {}) {
        this.componentRegistry = state.componentRegistry ?? componentRegistry;
        this.contentEntryCache = state.contentEntryCache ?? contentEntryCache;
        this.documentStoreManager = state.documentStoreManager ?? documentStoreManager;
    }

    public init(config: ContentSDKConfig, afterInit?: () => void): void {
        // `JSON.stringify` leaves out functions (`headers`, `headersProvider`, the loaders) and keeps only the
        // fields of class instances, so those are compared by identity.
        const lastConfig = {
            hash: JSON.stringify(config),
            references: getReferences(config)
        };
        if (
            this.lastConfig &&
            this.lastConfig.hash === lastConfig.hash &&
            this.lastConfig.references.length === lastConfig.references.length &&
            this.lastConfig.references.every(
                (value, index) => value === lastConfig.references[index]
            )
        ) {
            return;
        }

        this.lastConfig = lastConfig;
        this.headersProvider = config.headersProvider;
        if (config.contentEntryLoader) {
            this.contentEntryCache.setLoader(config.contentEntryLoader);
        }
        const apiClient = new ApiClient({
            apiHost: config.apiHost,
            apiKey: config.apiKey,
            apiTenant: config.apiTenant,
            headers: config.headers,
            preview: config.preview
        });

        const dataProvider = new DefaultDataProvider({ apiClient });

        // The loader is created on first use, so a default set after this call still applies.
        this.componentLoaderFactory = config.componentLoader;
        this.componentLoaderParams = {
            apiClient,
            config: {
                apiHost: config.apiHost,
                apiKey: config.apiKey,
                apiTenant: config.apiTenant,
                headers: config.headers
            }
        };
        this.componentLoader = undefined;
        this.dataProvider = dataProvider;

        let liveSdk: IContentSdk = new LiveSdk(dataProvider, this.documentStoreManager);

        if (config.preview && !environment.isEditing()) {
            this.isPreview = true;
            liveSdk = new PreviewSdk(
                dataProvider,
                liveSdk,
                config.previewParams,
                config.headersProvider
            );
        }

        const theme = Theme.from(config.theme ?? {});

        if (environment.isClient()) {
            viewportManager.setBreakpoints(theme.breakpoints);
        }

        let editingSdk;
        if (environment.isEditing()) {
            editingSdk = new EditingSdk(liveSdk, theme, {
                componentRegistry: this.componentRegistry,
                documentStoreManager: this.documentStoreManager
            });
        }

        this.sdk = new InternalContentSdk(
            new RedirectsProvider(apiClient),
            liveSdk as LiveSdk,
            editingSdk
        );

        if (typeof afterInit === "function") {
            afterInit();
        }
    }

    public getEditingSdk() {
        this.assertInitialized();
        return this.sdk.getEditingSdk();
    }

    public getPage(path: string) {
        this.assertInitialized();
        return this.sdk.getPage(path);
    }

    /**
     * The published layout with the slug, composed with the global components of `language`, to render
     * content in (e.g. a CMS entry whose model names the layout). `null` when no such layout is published.
     */
    public getLayout(params: GetLayoutParams) {
        this.assertInitialized();
        return this.sdk.getLayout(params);
    }

    public getPageExperiment(path: string): Promise<ActiveExperiment | null> {
        return this.requireDataProvider().getPageExperiment(path);
    }

    public getVariantContent(variantId: string): Promise<VariantContent | null> {
        return this.requireDataProvider().getVariantContent(variantId);
    }

    public getExperimentPaused(experimentId: string): Promise<boolean> {
        return this.requireDataProvider().getExperimentPaused(experimentId);
    }

    /**
     * Resolve and render the right page for the current visitor (control or a variant),
     * server-side. Bucketing, targeting, exposure emission, and cache-key handling are all
     * encapsulated here so projects do not reimplement them. See {@link getPageWithExperiment}.
     */
    public getPageWithExperiment(
        path: string,
        options?: GetPageWithExperimentOptions
    ): Promise<ExperimentRenderResult> {
        this.assertInitialized();
        this.requireDataProvider();
        const experimentOptions: GetPageWithExperimentOptions = { ...options };
        if (this.headersProvider && !experimentOptions.headersProvider) {
            experimentOptions.headersProvider = this.headersProvider;
        }
        return getPageWithExperiment(
            {
                getPage: p => this.getPage(p),
                getPageExperiment: p => this.getPageExperiment(p),
                getVariantContent: id => this.getVariantContent(id),
                getExperimentPaused: id => this.getExperimentPaused(id)
            },
            path,
            experimentOptions
        );
    }

    public listPages(options?: ListPagesOptions) {
        this.assertInitialized();
        return this.sdk.listPages(options);
    }

    public async getAllRedirects() {
        this.assertInitialized();
        return this.sdk.getAllRedirects();
    }

    getRedirectByPath(path: string): Promise<PublicRedirect | undefined> {
        this.assertInitialized();
        return this.sdk.getRedirectByPath(path);
    }

    registerComponent(blueprint: Component): void {
        this.assertInitialized();
        this.componentRegistry.register(blueprint);
    }

    getComponent(name: string): Component | undefined {
        return componentRegistry.get(name);
    }

    getComponentManifests() {
        return componentRegistry.getManifests();
    }

    resolveElement(params: ResolveElementParams): ResolvedComponent[] | null {
        this.assertInitialized();
        return new ComponentResolver(this.componentRegistry, this.contentEntryCache).resolve(
            params
        );
    }

    /**
     * Load every component the document references that isn't registered yet, through the
     * component loader, and register what it returns. Call it before rendering the document.
     * Nothing is cached here: an unregistered component goes to the loader on every call.
     */
    public async loadDocumentComponents(document: Document): Promise<void> {
        this.assertInitialized();
        const names = new Set<string>();
        for (const element of Object.values(document.elements)) {
            const name = element.component?.name;
            if (name && !this.componentRegistry.get(name)) {
                names.add(name);
            }
        }

        const loader = this.getComponentLoader();
        const loads = Array.from(names).map(name => loader.loadComponent({ name }));
        const components = await Promise.all(loads);

        for (const component of components) {
            if (component) {
                this.componentRegistry.register(component);
            }
        }
    }

    private getComponentLoader(): ComponentLoader {
        if (!this.componentLoader) {
            this.componentLoader = createComponentLoader(
                this.componentLoaderFactory,
                this.componentLoaderParams!
            );
        }
        return this.componentLoader;
    }

    public getComponentRegistry(): ComponentRegistry {
        return this.componentRegistry;
    }

    public getContentEntryCache(): ContentEntryCache {
        return this.contentEntryCache;
    }

    public getDocumentStoreManager(): DocumentStoreManager {
        return this.documentStoreManager;
    }

    isEditing() {
        return environment.isEditing();
    }

    isPreviewing() {
        return this.isPreview;
    }

    private assertInitialized(): asserts this is this & {
        sdk: IContentSdk;
    } {
        if (!this.sdk) {
            throw new Error(`ContentSdk has not been initialized!`);
        }
    }

    private requireDataProvider(): IDataProvider {
        if (!this.dataProvider) {
            throw new Error(`ContentSdk has not been initialized!`);
        }
        return this.dataProvider;
    }
}

export const contentSdk = new ContentSdk();
