import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { AiChatsGateway as GatewayAbstraction } from "./abstractions.js";
import type { AiChat } from "./abstractions.js";
import type { AiChatSummary } from "./abstractions.js";
import type { AiChatsPage } from "./abstractions.js";

const ERROR_FIELDS = /* GraphQL */ `
    error {
        code
        message
        data
    }
`;

const LIST_AI_CHATS = /* GraphQL */ `
    query ListAiChats($after: String) {
        aiPowerUps {
            listAiChats(after: $after) {
                data {
                    id
                    title
                    createdOn
                    savedOn
                }
                meta {
                    cursor
                    hasMoreItems
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const GET_AI_CHAT = /* GraphQL */ `
    query GetAiChat($id: ID!) {
        aiPowerUps {
            getAiChat(id: $id) {
                data {
                    id
                    title
                    createdOn
                    savedOn
                    messages
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const DELETE_AI_CHAT = /* GraphQL */ `
    mutation DeleteAiChat($id: ID!) {
        aiPowerUps {
            deleteAiChat(id: $id) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

interface GraphQLError {
    code: string;
    message: string;
    data: Record<string, any> | null;
}

interface Response<TData, TMeta = undefined> {
    data: TData | null;
    meta?: TMeta;
    error: GraphQLError | null;
}

interface ListResponse {
    aiPowerUps: {
        listAiChats: Response<AiChatSummary[], { cursor: string | null; hasMoreItems: boolean }>;
    };
}

interface GetResponse {
    aiPowerUps: { getAiChat: Response<AiChat> };
}

interface DeleteResponse {
    aiPowerUps: { deleteAiChat: Response<boolean> };
}

/** A list or delete that answers no `data` and no error is still a failure. */
function required<TData>(data: TData | null): TData {
    if (data === null) {
        throw new GatewayError({ message: "The API returned no data." });
    }
    return data;
}

class AiChatsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async list(after?: string): Promise<AiChatsPage> {
        let meta: { cursor: string | null; hasMoreItems: boolean } | undefined;
        const data = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListResponse>({
                query: LIST_AI_CHATS,
                variables: { after }
            });

            const result = response.aiPowerUps.listAiChats;
            meta = result.meta;
            return result;
        });
        const chats = required(data);

        let cursor: string | null = null;
        if (meta?.hasMoreItems) {
            cursor = meta.cursor;
        }

        return { chats, cursor };
    }

    async get(id: string): Promise<AiChat | null> {
        return unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetResponse>({
                query: GET_AI_CHAT,
                variables: { id }
            });

            return response.aiPowerUps.getAiChat;
        });
    }

    async delete(id: string): Promise<void> {
        const data = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteResponse>({
                query: DELETE_AI_CHAT,
                variables: { id }
            });

            return response.aiPowerUps.deleteAiChat;
        });

        required(data);
    }
}

export const AiChatsGateway = GatewayAbstraction.createImplementation({
    implementation: AiChatsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
