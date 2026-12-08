import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CollaborationGateway as GatewayAbstraction } from "./abstractions.js";
import type { IListThreadsOptions } from "./abstractions.js";
import type { IListThreadsResult } from "./abstractions.js";
import type { CollabMessage } from "~/admin/types.js";
import type { CollabThread } from "~/admin/types.js";
import type { CollabThreadsMeta } from "~/admin/types.js";
import type { CollabUser } from "~/admin/types.js";
import type { CreateThreadInput } from "~/admin/types.js";
import type { ListThreadsWhere } from "~/admin/types.js";
import { ERROR_FIELDS } from "./graphqlFields.js";
import { MESSAGE_FIELDS } from "./graphqlFields.js";
import { THREAD_FIELDS } from "./graphqlFields.js";

const LIST_QUERY = /* GraphQL */ `
    query ListCollabThreads($where: ListCollabThreadsWhereInput!, $limit: Int, $after: String) {
        collaboration {
            listCollabThreads(where: $where, limit: $limit, after: $after) {
                data ${THREAD_FIELDS}
                meta { totalCount hasMoreItems cursor }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const CREATE_MUTATION = /* GraphQL */ `
    mutation CreateCollabThread($input: CreateCollabThreadInput!) {
        collaboration { createCollabThread(input: $input) { data ${THREAD_FIELDS} ${ERROR_FIELDS} } }
    }
`;

const REPLY_MUTATION = /* GraphQL */ `
    mutation ReplyToCollabThread($threadId: ID!, $body: String!, $mentions: [String!]) {
        collaboration {
            replyToCollabThread(threadId: $threadId, body: $body, mentions: $mentions) {
                data ${MESSAGE_FIELDS}
                ${ERROR_FIELDS}
            }
        }
    }
`;

const RESOLVE_MUTATION = /* GraphQL */ `
    mutation ResolveCollabThread($id: ID!) {
        collaboration { resolveCollabThread(id: $id) { data ${THREAD_FIELDS} ${ERROR_FIELDS} } }
    }
`;

const REOPEN_MUTATION = /* GraphQL */ `
    mutation ReopenCollabThread($id: ID!) {
        collaboration { reopenCollabThread(id: $id) { data ${THREAD_FIELDS} ${ERROR_FIELDS} } }
    }
`;

const DELETE_MUTATION = /* GraphQL */ `
    mutation DeleteCollabThread($id: ID!) {
        collaboration { deleteCollabThread(id: $id) { data ${ERROR_FIELDS} } }
    }
`;

const UPDATE_MESSAGE_MUTATION = /* GraphQL */ `
    mutation UpdateCollabMessage($threadId: ID!, $messageId: ID!, $body: String!) {
        collaboration {
            updateCollabMessage(threadId: $threadId, messageId: $messageId, body: $body) {
                data ${MESSAGE_FIELDS}
                ${ERROR_FIELDS}
            }
        }
    }
`;

const DELETE_MESSAGE_MUTATION = /* GraphQL */ `
    mutation DeleteCollabMessage($threadId: ID!, $messageId: ID!) {
        collaboration {
            deleteCollabMessage(threadId: $threadId, messageId: $messageId) {
                data ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_USERS_QUERY = /* GraphQL */ `
    query CollabListMentionableUsers {
        adminUsers {
            listUsers {
                data {
                    id
                    displayName
                    email
                    avatar
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

type Envelope<T> = GraphQLResponseEnvelope<T | null>;

interface ListResponse {
    collaboration: {
        listCollabThreads: Envelope<CollabThread[]> & { meta: CollabThreadsMeta | null };
    };
}

/*
 * Every failure, an error the API answered with or a request that never got an answer, is thrown as
 * a `GatewayError` with the API's own code, message and data. A mutation on an id the API answers
 * with no record returns `null`: the use case knows which NotFound error that is.
 */
class CollaborationGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async listThreads(
        where: ListThreadsWhere,
        options: IListThreadsOptions = {}
    ): Promise<IListThreadsResult> {
        const { data, meta } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListResponse>({
                query: LIST_QUERY,
                variables: { where, limit: options.limit, after: options.after }
            });
            return response.collaboration.listCollabThreads;
        });
        return {
            items: data || [],
            meta: meta || { totalCount: 0, hasMoreItems: false, cursor: null }
        };
    }

    async createThread(input: CreateThreadInput): Promise<CollabThread> {
        const { data: thread } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                collaboration: { createCollabThread: Envelope<CollabThread> };
            }>({ query: CREATE_MUTATION, variables: { input } });
            return response.collaboration.createCollabThread;
        });
        if (!thread) {
            throw new GatewayError({ message: "The API returned no thread." });
        }
        return thread;
    }

    async replyToThread(
        threadId: string,
        body: string,
        mentions?: string[]
    ): Promise<CollabMessage | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                collaboration: { replyToCollabThread: Envelope<CollabMessage> };
            }>({ query: REPLY_MUTATION, variables: { threadId, body, mentions } });
            return response.collaboration.replyToCollabThread;
        });
        return data;
    }

    async resolveThread(id: string): Promise<CollabThread | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                collaboration: { resolveCollabThread: Envelope<CollabThread> };
            }>({ query: RESOLVE_MUTATION, variables: { id } });
            return response.collaboration.resolveCollabThread;
        });
        return data;
    }

    async reopenThread(id: string): Promise<CollabThread | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                collaboration: { reopenCollabThread: Envelope<CollabThread> };
            }>({ query: REOPEN_MUTATION, variables: { id } });
            return response.collaboration.reopenCollabThread;
        });
        return data;
    }

    async deleteThread(id: string): Promise<void> {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                collaboration: { deleteCollabThread: Envelope<boolean> };
            }>({ query: DELETE_MUTATION, variables: { id } });
            return response.collaboration.deleteCollabThread;
        });
    }

    async updateMessage(
        threadId: string,
        messageId: string,
        body: string
    ): Promise<CollabMessage | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                collaboration: { updateCollabMessage: Envelope<CollabMessage> };
            }>({ query: UPDATE_MESSAGE_MUTATION, variables: { threadId, messageId, body } });
            return response.collaboration.updateCollabMessage;
        });
        return data;
    }

    async deleteMessage(threadId: string, messageId: string): Promise<void> {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                collaboration: { deleteCollabMessage: Envelope<boolean> };
            }>({ query: DELETE_MESSAGE_MUTATION, variables: { threadId, messageId } });
            return response.collaboration.deleteCollabMessage;
        });
    }

    async listMentionableUsers(): Promise<CollabUser[]> {
        const { data: users } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                adminUsers: { listUsers: Envelope<CollabUser[]> };
            }>({ query: LIST_USERS_QUERY });
            return response.adminUsers.listUsers;
        });
        return users || [];
    }
}

export const CollaborationGateway = GatewayAbstraction.createImplementation({
    implementation: CollaborationGatewayImpl,
    dependencies: [MainGraphQLClient]
});
