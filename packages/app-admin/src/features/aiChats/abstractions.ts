import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AiChatNotFoundError } from "~/domain/aiChat/errors.js";
import type { AdminAssistantMessage } from "~/features/adminAssistant/abstractions.js";

/** A row in the chats panel. The messages stay on the server until the chat is opened. */
export interface AiChatSummary {
    id: string;
    title: string;
    createdOn: string;
    savedOn: string;
}

/** A saved conversation, with the messages the assistant replays to continue it. */
export interface AiChat extends AiChatSummary {
    messages: AdminAssistantMessage[];
}

export interface AiChatsPage {
    chats: AiChatSummary[];
    /** Pass it back to read the next page; `null` on the last one. */
    cursor: string | null;
}

/**
 * What fixes a run the assistant could not save: asking again, when the store itself failed, or
 * only a new chat, when the chat is too large or the run cannot be repeated safely.
 */
export type AiChatSaveFailure = "retryable" | "final";

/**
 * Calls the `aiPowerUps` chat operations. The api registers them only with the admin assistant
 * licensed, the same condition the palette checks before offering the assistant at all.
 *
 * Every method throws a `GatewayError` on failure.
 */
export interface IAiChatsGateway {
    list(after?: string): Promise<AiChatsPage>;
    /** `null` when the API answers with no chat and no error. */
    get(id: string): Promise<AiChat | null>;
    delete(id: string): Promise<void>;
}

export const AiChatsGateway = createAbstraction<IAiChatsGateway>("AiChatsGateway");

export namespace AiChatsGateway {
    export type Interface = IAiChatsGateway;
    export type Page = AiChatsPage;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
}

/**
 * The signed-in identity's saved chats, as one list everything shares.
 *
 * The assistant tells it what it saved and the chats panel reads from it, so a chat the assistant
 * creates shows up in the panel without the panel asking the server again.
 */
export interface IAiChatsRepositoryErrors {
    notFound: AiChatNotFoundError;
    domain: DomainError;
}

type RepositoryError = IAiChatsRepositoryErrors[keyof IAiChatsRepositoryErrors];

export interface IAiChatsRepository {
    /** Newest created first, as the server lists them. Holds the pages read so far. */
    readonly chats: AiChatSummary[];
    readonly hasMore: boolean;
    readonly loading: boolean;
    /** Why the last read failed, until the next one starts. */
    readonly error: string | null;
    /**
     * Read the first page again, dropping what was read before. A failure also sets `error`; a
     * read that a newer one replaced resolves `ok` without touching the list.
     */
    load(): Promise<Result<void, DomainError>>;
    /** Read the page after the last one read. Does nothing on the last page. */
    loadMore(): Promise<Result<void, DomainError>>;
    get(id: string): Promise<Result<AiChat, RepositoryError>>;
    /** A chat the server saved: updated in the list, or put first if it is new. */
    remember(chat: AiChatSummary): void;
    delete(id: string): Promise<Result<void, DomainError>>;
}

export const AiChatsRepository = createAbstraction<IAiChatsRepository>("AiChatsRepository");

export namespace AiChatsRepository {
    export type Interface = IAiChatsRepository;
    export type Summary = AiChatSummary;
    export type Chat = AiChat;
    export type Error = RepositoryError;
}
