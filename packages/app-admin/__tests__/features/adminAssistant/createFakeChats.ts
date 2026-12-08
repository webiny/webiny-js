import { Result } from "@webiny/feature/admin";
import type { AiChatsRepository } from "~/features/aiChats/abstractions";
import { AiChatNotFoundError } from "~/domain/aiChat/errors.js";

/**
 * An in-memory chats repository. It records every chat the presenter tells it was saved, and opens
 * the chats a test puts in it.
 */
export const createFakeChats = (chats: AiChatsRepository.Summary[] = []) => {
    const remembered: AiChatsRepository.Summary[] = [];
    const stored = new Map<string, AiChatsRepository.Chat>();

    const repository: AiChatsRepository.Interface = {
        chats,
        hasMore: false,
        loading: false,
        error: null,
        async load() {
            return Result.ok();
        },
        async loadMore() {
            return Result.ok();
        },
        async get(id) {
            const chat = stored.get(id);
            if (!chat) {
                return Result.fail(new AiChatNotFoundError(id));
            }
            return Result.ok(chat);
        },
        remember(chat) {
            remembered.push(chat);
        },
        async delete(id) {
            stored.delete(id);
            return Result.ok();
        }
    };

    const put = (chat: AiChatsRepository.Chat): void => {
        stored.set(chat.id, chat);
    };

    return { repository, remembered, put };
};
