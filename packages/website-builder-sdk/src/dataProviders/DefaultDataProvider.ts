import type { GetLayoutParams } from "~/types.js";
import type { IDataProvider } from "~/types.js";
import type { ListPagesOptions } from "~/types.js";
import type { ListPagesResult } from "~/types.js";
import type { PublicLayout } from "~/types.js";
import type { PublicPage } from "~/types.js";
import type { ActiveExperiment } from "~/experiments/types.js";
import type { VariantContent } from "~/experiments/types.js";
import type { ApiClient } from "~/dataProviders/ApiClient.js";
import { GET_PAGE_BY_PATH } from "./GET_PAGE_BY_PATH.js";
import { GET_PAGE_BY_ID } from "./GET_PAGE_BY_ID.js";
import { GET_LAYOUT_BY_SLUG } from "./GET_LAYOUT_BY_SLUG.js";
import { LIST_PUBLISHED_PAGES } from "./LIST_PUBLISHED_PAGES.js";
import { GET_PAGE_EXPERIMENT } from "./GET_PAGE_EXPERIMENT.js";
import { GET_VARIANT_CONTENT } from "./GET_VARIANT_CONTENT.js";
import { GET_EXPERIMENT_PAUSED } from "./GET_EXPERIMENT_PAUSED.js";

interface DefaultDataProviderConfig {
    apiClient: ApiClient;
}

const ignoreActions = [".well-known", "_next"];

export class DefaultDataProvider implements IDataProvider {
    private config: DefaultDataProviderConfig;

    constructor(config: DefaultDataProviderConfig) {
        this.config = config;
    }

    public async getPageByPath(path: string): Promise<PublicPage | null> {
        const result = await this.config.apiClient.query({
            query: GET_PAGE_BY_PATH,
            variables: {
                path
            }
        });

        this.checkForErrors(`getPageByPath:${path}`, result.websiteBuilder.getPageByPath);

        return result.websiteBuilder.getPageByPath.data;
    }

    public async getPageById(id: string): Promise<PublicPage | null> {
        const result = await this.config.apiClient.query({
            query: GET_PAGE_BY_ID,
            variables: {
                id
            }
        });

        this.checkForErrors("getPageById", result.websiteBuilder.getPageById);

        return result.websiteBuilder.getPageById.data;
    }

    public async getLayoutBySlug(params: GetLayoutParams): Promise<PublicLayout | null> {
        const result = await this.config.apiClient.query({
            query: GET_LAYOUT_BY_SLUG,
            variables: {
                slug: params.slug,
                language: params.language ?? null
            }
        });

        this.checkForErrors(
            `getLayoutBySlug:${params.slug}`,
            result.websiteBuilder.getLayoutBySlug
        );

        return result.websiteBuilder.getLayoutBySlug.data ?? null;
    }

    public async listPages(options?: ListPagesOptions): Promise<ListPagesResult> {
        const { where, ...rest } = options ?? {};

        const result = await this.config.apiClient.query({
            query: LIST_PUBLISHED_PAGES,
            variables: {
                where: {
                    ...where,
                    published: true
                },
                ...rest
            }
        });

        this.checkForErrors("listPages", result.websiteBuilder.listPages);

        return {
            data: result.websiteBuilder.listPages.data ?? [],
            meta: result.websiteBuilder.listPages.meta ?? {
                hasMoreItems: false,
                totalCount: 0,
                cursor: null
            }
        };
    }

    public async getPageExperiment(path: string): Promise<ActiveExperiment | null> {
        const result = await this.config.apiClient.query({
            query: GET_PAGE_EXPERIMENT,
            variables: {
                path
            }
        });

        this.checkForErrors(`getPageExperiment:${path}`, result.websiteBuilder.getPageExperiment);

        return result.websiteBuilder.getPageExperiment.data ?? null;
    }

    public async getVariantContent(variantId: string): Promise<VariantContent | null> {
        const result = await this.config.apiClient.query({
            query: GET_VARIANT_CONTENT,
            variables: {
                id: variantId
            }
        });

        this.checkForErrors(
            `getVariantContent:${variantId}`,
            result.websiteBuilder.getVariantContent
        );

        return result.websiteBuilder.getVariantContent.data ?? null;
    }

    public async getExperimentPaused(experimentId: string): Promise<boolean> {
        // Uncached: the kill-switch must take effect immediately, even while page/variant content
        // stays cached.
        const result = await this.config.apiClient.query(
            {
                query: GET_EXPERIMENT_PAUSED,
                variables: { experimentId }
            },
            { noStore: true }
        );

        this.checkForErrors(
            `getExperimentPaused:${experimentId}`,
            result.websiteBuilder.getExperimentPaused
        );

        return result.websiteBuilder.getExperimentPaused.data === true;
    }

    private checkForErrors(action: string, data: any) {
        if (data.error) {
            // TODO: investigate how these ignored actions make their way to the SDK.
            if (ignoreActions.some(item => action.includes(item))) {
                return;
            }
            console.error(`Could not execute "${action}". Reason: ${data.error.message}`);
        }
    }
}
