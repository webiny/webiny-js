import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { type GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { type CreateLayoutData } from "./abstractions.js";
import { type Layout } from "./abstractions.js";
import { type LayoutSettings } from "./abstractions.js";
import { type LayoutUsage } from "./abstractions.js";
import { LayoutsGateway as GatewayAbstraction } from "./abstractions.js";
import { type UpdateLayoutData } from "./abstractions.js";

const LAYOUT_FIELDS = /* GraphQL */ `
    id
    entryId
    status
    version
    locked
    live {
        version
    }
    properties
    metadata
    elements
    bindings
    extensions
    createdOn
    savedOn
    modifiedOn
    createdBy {
        id
        displayName
    }
    savedBy {
        id
        displayName
    }
`;

const ERROR_FIELDS = /* GraphQL */ `
    error {
        code
        message
        data
    }
`;

const layoutResponse = (operation: string) => /* GraphQL */ `
    ${operation} {
        data {
            ${LAYOUT_FIELDS}
        }
        ${ERROR_FIELDS}
    }
`;

const LIST_LAYOUTS = /* GraphQL */ `
    query ListLayouts {
        websiteBuilder {
            ${layoutResponse("listLayouts")}
        }
    }
`;

const GET_LAYOUT = /* GraphQL */ `
    query GetLayout($id: ID!) {
        websiteBuilder {
            ${layoutResponse("getLayout(id: $id)")}
        }
    }
`;

const GET_LAYOUT_REVISIONS = /* GraphQL */ `
    query GetLayoutRevisions($entryId: ID!) {
        websiteBuilder {
            ${layoutResponse("getLayoutRevisions(entryId: $entryId)")}
        }
    }
`;

const GET_PAGE_LAYOUT = /* GraphQL */ `
    query GetPageLayout($id: ID!, $language: String) {
        websiteBuilder {
            ${layoutResponse("getPageLayout(id: $id, language: $language)")}
        }
    }
`;

const GET_LAYOUT_SETTINGS = /* GraphQL */ `
    query GetLayoutSettings {
        websiteBuilder {
            getLayoutSettings {
                data {
                    defaultLayout
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const GET_LAYOUT_USAGE = /* GraphQL */ `
    query GetLayoutUsage($id: ID!) {
        websiteBuilder {
            getLayoutUsage(id: $id) {
                data {
                    pages
                    isDefault
                    models {
                        modelId
                        name
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const CREATE_LAYOUT = /* GraphQL */ `
    mutation CreateLayout($data: WbLayoutCreateInput!) {
        websiteBuilder {
            ${layoutResponse("createLayout(data: $data)")}
        }
    }
`;

const UPDATE_LAYOUT = /* GraphQL */ `
    mutation UpdateLayout($id: ID!, $data: WbLayoutUpdateInput!) {
        websiteBuilder {
            ${layoutResponse("updateLayout(id: $id, data: $data)")}
        }
    }
`;

const PUBLISH_LAYOUT = /* GraphQL */ `
    mutation PublishLayout($id: ID!) {
        websiteBuilder {
            ${layoutResponse("publishLayout(id: $id)")}
        }
    }
`;

const UNPUBLISH_LAYOUT = /* GraphQL */ `
    mutation UnpublishLayout($id: ID!) {
        websiteBuilder {
            ${layoutResponse("unpublishLayout(id: $id)")}
        }
    }
`;

const CREATE_LAYOUT_REVISION_FROM = /* GraphQL */ `
    mutation CreateLayoutRevisionFrom($id: ID!) {
        websiteBuilder {
            ${layoutResponse("createLayoutRevisionFrom(id: $id)")}
        }
    }
`;

const DELETE_LAYOUT_REVISION = /* GraphQL */ `
    mutation DeleteLayoutRevision($id: ID!) {
        websiteBuilder {
            deleteLayoutRevision(id: $id) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

const DELETE_LAYOUT = /* GraphQL */ `
    mutation DeleteLayout($id: ID!) {
        websiteBuilder {
            deleteLayout(id: $id) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

const DUPLICATE_LAYOUT = /* GraphQL */ `
    mutation DuplicateLayout($id: ID!) {
        websiteBuilder {
            ${layoutResponse("duplicateLayout(id: $id)")}
        }
    }
`;

const TRANSLATE_LAYOUT = /* GraphQL */ `
    mutation TranslateLayout($id: ID!, $language: String!) {
        websiteBuilder {
            ${layoutResponse("translateLayout(id: $id, language: $language)")}
        }
    }
`;

const SET_DEFAULT_LAYOUT = /* GraphQL */ `
    mutation SetDefaultLayout($id: ID) {
        websiteBuilder {
            setDefaultLayout(id: $id) {
                data {
                    defaultLayout
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

type Response<TOperation extends string, T> = {
    websiteBuilder: Record<TOperation, GraphQLResponseEnvelope<T>>;
};

type LayoutDto = Partial<Layout> & { id: string; entryId: string };

// The API's shape, with defaults for fields that may be empty.
const toLayout = (dto: LayoutDto): Layout => {
    return {
        id: dto.id,
        entryId: dto.entryId,
        status: dto.status ?? "draft",
        version: dto.version ?? 1,
        locked: dto.locked ?? false,
        live: dto.live ?? null,
        properties: { ...dto.properties, title: dto.properties?.title ?? "" },
        metadata: dto.metadata ?? {},
        elements: dto.elements ?? {},
        bindings: dto.bindings ?? {},
        extensions: dto.extensions ?? {},
        createdOn: dto.createdOn ?? null,
        savedOn: dto.savedOn ?? null,
        modifiedOn: dto.modifiedOn ?? null,
        createdBy: dto.createdBy ?? null,
        savedBy: dto.savedBy ?? null
    };
};

const toSettings = (dto: Partial<LayoutSettings> | null): LayoutSettings => {
    return { defaultLayout: dto?.defaultLayout ?? null };
};

class LayoutsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    // Runs one operation and returns its `data`, or throws a `GatewayError`.
    private async run<TOperation extends string, T>(
        operation: TOperation,
        query: string,
        variables?: Record<string, unknown>
    ): Promise<T> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<Response<TOperation, T>>({
                query,
                variables
            });
            return response.websiteBuilder[operation];
        });
        return data;
    }

    async list() {
        const layouts = await this.run<"listLayouts", LayoutDto[] | null>(
            "listLayouts",
            LIST_LAYOUTS
        );
        return (layouts ?? []).map(toLayout);
    }

    async get(id: string) {
        const layout = await this.run<"getLayout", LayoutDto | null>("getLayout", GET_LAYOUT, {
            id
        });
        return layout ? toLayout(layout) : null;
    }

    async getRevisions(entryId: string) {
        const revisions = await this.run<"getLayoutRevisions", LayoutDto[] | null>(
            "getLayoutRevisions",
            GET_LAYOUT_REVISIONS,
            { entryId }
        );
        return (revisions ?? []).map(toLayout);
    }

    async getPageLayout(layoutId: string, language: string | null) {
        const layout = await this.run<"getPageLayout", LayoutDto | null>(
            "getPageLayout",
            GET_PAGE_LAYOUT,
            { id: layoutId, language: language ?? null }
        );
        return layout ? toLayout(layout) : null;
    }

    async getSettings() {
        const settings = await this.run<"getLayoutSettings", Partial<LayoutSettings> | null>(
            "getLayoutSettings",
            GET_LAYOUT_SETTINGS
        );
        return toSettings(settings);
    }

    async getUsage(id: string) {
        const usage = await this.run<"getLayoutUsage", Partial<LayoutUsage> | null>(
            "getLayoutUsage",
            GET_LAYOUT_USAGE,
            { id }
        );
        return {
            pages: usage?.pages ?? 0,
            isDefault: usage?.isDefault ?? false,
            models: usage?.models ?? []
        };
    }

    async create(data: CreateLayoutData) {
        const properties: Record<string, unknown> = { title: data.title };
        if (data.slug) {
            properties.slug = data.slug;
        }
        if (data.language) {
            properties.language = data.language;
        }

        const layout = await this.run<"createLayout", LayoutDto>("createLayout", CREATE_LAYOUT, {
            data: { properties }
        });
        return toLayout(layout);
    }

    async update(id: string, data: UpdateLayoutData) {
        const layout = await this.run<"updateLayout", LayoutDto>("updateLayout", UPDATE_LAYOUT, {
            id,
            data
        });
        return toLayout(layout);
    }

    async publish(id: string) {
        const layout = await this.run<"publishLayout", LayoutDto>("publishLayout", PUBLISH_LAYOUT, {
            id
        });
        return toLayout(layout);
    }

    async unpublish(id: string) {
        const layout = await this.run<"unpublishLayout", LayoutDto>(
            "unpublishLayout",
            UNPUBLISH_LAYOUT,
            { id }
        );
        return toLayout(layout);
    }

    async createRevisionFrom(id: string) {
        const layout = await this.run<"createLayoutRevisionFrom", LayoutDto>(
            "createLayoutRevisionFrom",
            CREATE_LAYOUT_REVISION_FROM,
            { id }
        );
        return toLayout(layout);
    }

    async deleteRevision(id: string) {
        await this.run<"deleteLayoutRevision", boolean>(
            "deleteLayoutRevision",
            DELETE_LAYOUT_REVISION,
            { id }
        );
    }

    async delete(entryId: string) {
        await this.run<"deleteLayout", boolean>("deleteLayout", DELETE_LAYOUT, { id: entryId });
    }

    async duplicate(id: string) {
        const layout = await this.run<"duplicateLayout", LayoutDto>(
            "duplicateLayout",
            DUPLICATE_LAYOUT,
            { id }
        );
        return toLayout(layout);
    }

    async translate(id: string, language: string) {
        const layout = await this.run<"translateLayout", LayoutDto>(
            "translateLayout",
            TRANSLATE_LAYOUT,
            { id, language }
        );
        return toLayout(layout);
    }

    async setDefaultLayout(entryId: string | null) {
        const settings = await this.run<"setDefaultLayout", Partial<LayoutSettings> | null>(
            "setDefaultLayout",
            SET_DEFAULT_LAYOUT,
            { id: entryId }
        );
        return toSettings(settings);
    }
}

export const LayoutsGateway = GatewayAbstraction.createImplementation({
    implementation: LayoutsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
