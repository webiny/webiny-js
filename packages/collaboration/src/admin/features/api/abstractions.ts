import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CollabMessage } from "~/admin/types.js";
import type { CollabThread } from "~/admin/types.js";
import type { CollabThreadsMeta } from "~/admin/types.js";
import type { CollabUser } from "~/admin/types.js";
import type { CreateThreadInput } from "~/admin/types.js";
import type { ListThreadsWhere } from "~/admin/types.js";

export interface IListThreadsResult {
    items: CollabThread[];
    meta: CollabThreadsMeta;
}

export interface IListThreadsOptions {
    limit?: number;
    after?: string | null;
}

/**
 * Multi-method data-access surface for the collaboration GraphQL API, shared by the collaboration
 * use cases. Every failure is thrown as a `GatewayError`. Mutations on an id return `null` when the
 * API answers with no record.
 */
export interface ICollaborationGateway {
    listThreads(
        where: ListThreadsWhere,
        options?: IListThreadsOptions
    ): Promise<IListThreadsResult>;
    createThread(input: CreateThreadInput): Promise<CollabThread>;
    replyToThread(
        threadId: string,
        body: string,
        mentions?: string[]
    ): Promise<CollabMessage | null>;
    resolveThread(id: string): Promise<CollabThread | null>;
    reopenThread(id: string): Promise<CollabThread | null>;
    deleteThread(id: string): Promise<void>;
    updateMessage(threadId: string, messageId: string, body: string): Promise<CollabMessage | null>;
    deleteMessage(threadId: string, messageId: string): Promise<void>;
    /** Tenant members that can be @mentioned. */
    listMentionableUsers(): Promise<CollabUser[]>;
}

export const CollaborationGateway =
    createAbstraction<ICollaborationGateway>("Collaboration/Gateway");

export namespace CollaborationGateway {
    export type Interface = ICollaborationGateway;
    export type ListResult = IListThreadsResult;
    export type ListOptions = IListThreadsOptions;
    // Thrown, never returned: the use cases turn it into a failed `Result`.
    export type Error = GatewayError;
}
