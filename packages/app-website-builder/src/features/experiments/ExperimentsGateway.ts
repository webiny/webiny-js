import { ExperimentsGateway as GatewayAbstraction } from "./abstractions.js";
import type { CreateExperimentInput } from "./types.js";
import type { CreateVariantInput } from "./types.js";
import type { ExperimentDto } from "./types.js";
import type { UpdateExperimentInput } from "./types.js";
import type { UpdateVariantInput } from "./types.js";
import type { VariantContentDto } from "./types.js";
import type { VariantDto } from "./types.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { type GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

const EXPERIMENT_FIELDS = /* GraphQL */ `
    id
    entryId
    pageEntryId
    baselineRevisionId
    status
    name
    trafficSplit
    targeting
    analytics
    startedOn
    stoppedOn
    winningVariantId
`;

const VARIANT_FIELDS = /* GraphQL */ `
    id
    entryId
    experimentId
    name
    status
`;

const VARIANT_CONTENT_FIELDS = /* GraphQL */ `
    ${VARIANT_FIELDS}
    properties
    metadata
    bindings
    elements
    extensions
`;

const ERROR_FIELDS = /* GraphQL */ `
    code
    message
    data
`;

type Envelope<T> = GraphQLResponseEnvelope<T>;

class ExperimentsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async listExperiments(pageEntryId: string): Promise<ExperimentDto[]> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { listExperiments: Envelope<ExperimentDto[]> };
            }>({
                query: /* GraphQL */ `
                    query ListExperiments($pageEntryId: String!) {
                        websiteBuilder {
                            listExperiments(pageEntryId: $pageEntryId) {
                                data { ${EXPERIMENT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { pageEntryId }
            });
            return response.websiteBuilder.listExperiments;
        });
        return data ?? [];
    }

    async getExperiment(id: string): Promise<ExperimentDto | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { getExperiment: Envelope<ExperimentDto | null> };
            }>({
                query: /* GraphQL */ `
                    query GetExperiment($id: ID!) {
                        websiteBuilder {
                            getExperiment(id: $id) {
                                data { ${EXPERIMENT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { id }
            });
            return response.websiteBuilder.getExperiment;
        });
        return data;
    }

    async listVariants(experimentId: string): Promise<VariantDto[]> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { listVariants: Envelope<VariantDto[]> };
            }>({
                query: /* GraphQL */ `
                    query ListVariants($experimentId: String!) {
                        websiteBuilder {
                            listVariants(experimentId: $experimentId) {
                                data { ${VARIANT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { experimentId }
            });
            return response.websiteBuilder.listVariants;
        });
        return data ?? [];
    }

    async getVariant(id: string): Promise<VariantContentDto | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { getVariant: Envelope<VariantContentDto | null> };
            }>({
                query: /* GraphQL */ `
                    query GetVariant($id: ID!) {
                        websiteBuilder {
                            getVariant(id: $id) {
                                data { ${VARIANT_CONTENT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { id }
            });
            return response.websiteBuilder.getVariant;
        });
        return data;
    }

    async createExperiment(input: CreateExperimentInput): Promise<ExperimentDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { createExperiment: Envelope<ExperimentDto> };
            }>({
                query: /* GraphQL */ `
                    mutation CreateExperiment($data: WbExperimentCreateInput!) {
                        websiteBuilder {
                            createExperiment(data: $data) {
                                data { ${EXPERIMENT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { data: input }
            });
            return response.websiteBuilder.createExperiment;
        });
        return data;
    }

    async updateExperiment(id: string, input: UpdateExperimentInput): Promise<ExperimentDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { updateExperiment: Envelope<ExperimentDto> };
            }>({
                query: /* GraphQL */ `
                    mutation UpdateExperiment($id: ID!, $data: WbExperimentUpdateInput!) {
                        websiteBuilder {
                            updateExperiment(id: $id, data: $data) {
                                data { ${EXPERIMENT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { id, data: input }
            });
            return response.websiteBuilder.updateExperiment;
        });
        return data;
    }

    async startExperiment(id: string): Promise<ExperimentDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { startExperiment: Envelope<ExperimentDto> };
            }>({
                query: /* GraphQL */ `
                    mutation StartExperiment($id: ID!) {
                        websiteBuilder {
                            startExperiment(id: $id) {
                                data { ${EXPERIMENT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { id }
            });
            return response.websiteBuilder.startExperiment;
        });
        return data;
    }

    async stopExperiment(id: string): Promise<ExperimentDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { stopExperiment: Envelope<ExperimentDto> };
            }>({
                query: /* GraphQL */ `
                    mutation StopExperiment($id: ID!) {
                        websiteBuilder {
                            stopExperiment(id: $id) {
                                data { ${EXPERIMENT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { id }
            });
            return response.websiteBuilder.stopExperiment;
        });
        return data;
    }

    async deleteExperiment(id: string): Promise<boolean> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { deleteExperiment: Envelope<boolean> };
            }>({
                query: /* GraphQL */ `
                    mutation DeleteExperiment($id: ID!) {
                        websiteBuilder {
                            deleteExperiment(id: $id) {
                                data
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { id }
            });
            return response.websiteBuilder.deleteExperiment;
        });
        return data ?? false;
    }

    async pauseExperiment(experimentEntryId: string): Promise<boolean> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { pauseExperiment: Envelope<boolean> };
            }>({
                query: /* GraphQL */ `
                    mutation PauseExperiment($experimentId: String!) {
                        websiteBuilder {
                            pauseExperiment(experimentId: $experimentId) {
                                data
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { experimentId: experimentEntryId }
            });
            return response.websiteBuilder.pauseExperiment;
        });
        return data ?? false;
    }

    async resumeExperiment(experimentEntryId: string): Promise<boolean> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { resumeExperiment: Envelope<boolean> };
            }>({
                query: /* GraphQL */ `
                    mutation ResumeExperiment($experimentId: String!) {
                        websiteBuilder {
                            resumeExperiment(experimentId: $experimentId) {
                                data
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { experimentId: experimentEntryId }
            });
            return response.websiteBuilder.resumeExperiment;
        });
        return data ?? false;
    }

    async getExperimentPaused(experimentEntryId: string): Promise<boolean> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { getExperimentPaused: Envelope<boolean> };
            }>({
                query: /* GraphQL */ `
                    query GetExperimentPaused($experimentId: String!) {
                        websiteBuilder {
                            getExperimentPaused(experimentId: $experimentId) {
                                data
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { experimentId: experimentEntryId }
            });
            return response.websiteBuilder.getExperimentPaused;
        });
        return data ?? false;
    }

    async createVariant(input: CreateVariantInput): Promise<VariantDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { createVariant: Envelope<VariantDto> };
            }>({
                query: /* GraphQL */ `
                    mutation CreateVariant($data: WbVariantCreateInput!) {
                        websiteBuilder {
                            createVariant(data: $data) {
                                data { ${VARIANT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { data: input }
            });
            return response.websiteBuilder.createVariant;
        });
        return data;
    }

    async updateVariant(id: string, input: UpdateVariantInput): Promise<VariantDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { updateVariant: Envelope<VariantDto> };
            }>({
                query: /* GraphQL */ `
                    mutation UpdateVariant($id: ID!, $data: WbVariantUpdateInput!) {
                        websiteBuilder {
                            updateVariant(id: $id, data: $data) {
                                data { ${VARIANT_FIELDS} }
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { id, data: input }
            });
            return response.websiteBuilder.updateVariant;
        });
        return data;
    }

    async deleteVariant(id: string): Promise<boolean> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                websiteBuilder: { deleteVariant: Envelope<boolean> };
            }>({
                query: /* GraphQL */ `
                    mutation DeleteVariant($id: ID!) {
                        websiteBuilder {
                            deleteVariant(id: $id) {
                                data
                                error { ${ERROR_FIELDS} }
                            }
                        }
                    }
                `,
                variables: { id }
            });
            return response.websiteBuilder.deleteVariant;
        });
        return data ?? false;
    }
}

export const ExperimentsGateway = GatewayAbstraction.createImplementation({
    implementation: ExperimentsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
