import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { DescribeNodeTypeGateway as GatewayAbstraction } from "./abstractions/index.js";

const DESCRIBE_NODE_TYPE = /* GraphQL */ `
    query DescribeNodeType($type: String!, $input: JSON) {
        navigationMenus {
            describeNodeType(type: $type, input: $input) {
                data
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface DescribeNodeTypeEnvelope {
    data: unknown;
    error: GraphQLResponseEnvelopeError | null;
}

interface DescribeNodeTypeNavigationMenus {
    describeNodeType: DescribeNodeTypeEnvelope;
}

interface DescribeNodeTypeResponse {
    navigationMenus: DescribeNodeTypeNavigationMenus;
}

interface DescribeNodeTypeVariables {
    type: string;
    input: Record<string, unknown> | null;
}

class DescribeNodeTypeGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(type: string, input?: Record<string, unknown>): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<
                DescribeNodeTypeResponse,
                DescribeNodeTypeVariables
            >({
                query: DESCRIBE_NODE_TYPE,
                variables: { type, input: input ?? null }
            });
            return response.navigationMenus.describeNodeType;
        });

        return data;
    }
}

export const DescribeNodeTypeGateway = GatewayAbstraction.createImplementation({
    implementation: DescribeNodeTypeGatewayImpl,
    dependencies: [MainGraphQLClient]
});
