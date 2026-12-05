import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { AiChatsGateway } from "~/features/aiChats/abstractions";
import { AiChatsRepository as RepositoryAbstraction } from "~/features/aiChats/abstractions";
import type { AiChatSummary } from "~/features/aiChats/abstractions";
import type { AiChatsPage } from "~/features/aiChats/abstractions";
import { AiChatsRepository } from "~/features/aiChats/AiChatsRepository.js";
import { AiChatsGateway as AiChatsGatewayImpl } from "~/features/aiChats/AiChatsGateway.js";
import { AiChatNotFoundError } from "~/domain/aiChat/errors.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";

const summary = (id: string): AiChatSummary => ({
    id,
    title: `Chat ${id}`,
    createdOn: "2026-10-19T10:00:00.000Z",
    savedOn: "2026-10-19T10:00:00.000Z"
});

/** A gateway that answers `list` from the given pages, keyed by the cursor that reads them. */
const setup = (pages: Record<string, AiChatsPage>) => {
    const container = new Container();
    const deleted: string[] = [];

    const gateway: AiChatsGateway.Interface = {
        async list(after) {
            const page = pages[after ?? "first"];
            if (!page) {
                throw new Error("Listing failed.");
            }
            return page;
        },
        async get() {
            throw new Error("Not used.");
        },
        async delete(id) {
            deleted.push(id);
        }
    };

    container.registerInstance(AiChatsGateway, gateway);
    container.register(AiChatsRepository);

    return { repository: container.resolve(RepositoryAbstraction), deleted };
};

describe("AiChatsRepository", () => {
    it("reads the first page, then the next one", async () => {
        const { repository } = setup({
            first: { chats: [summary("1"), summary("2")], cursor: "page-2" },
            "page-2": { chats: [summary("3")], cursor: null }
        });

        await repository.load();
        expect(repository.chats.map(chat => chat.id)).toEqual(["1", "2"]);
        expect(repository.hasMore).toBe(true);

        await repository.loadMore();
        expect(repository.chats.map(chat => chat.id)).toEqual(["1", "2", "3"]);
        expect(repository.hasMore).toBe(false);
    });

    it("leaves out a chat the next page repeats", async () => {
        const { repository } = setup({
            first: { chats: [summary("1")], cursor: "page-2" },
            "page-2": { chats: [summary("1"), summary("2")], cursor: null }
        });

        await repository.load();
        await repository.loadMore();

        expect(repository.chats.map(chat => chat.id)).toEqual(["1", "2"]);
    });

    it("keeps a chat saved again in its place, as the server lists it", async () => {
        const { repository } = setup({
            first: { chats: [summary("1"), summary("2")], cursor: null }
        });
        await repository.load();

        repository.remember({ ...summary("2"), title: "Renamed" });

        expect(repository.chats.map(chat => chat.id)).toEqual(["1", "2"]);
        expect(repository.chats[1].title).toBe("Renamed");
    });

    it("puts a new chat first", async () => {
        const { repository } = setup({
            first: { chats: [summary("1")], cursor: null }
        });
        await repository.load();

        repository.remember(summary("new"));

        expect(repository.chats.map(chat => chat.id)).toEqual(["new", "1"]);
    });

    it("drops a deleted chat", async () => {
        const { repository, deleted } = setup({
            first: { chats: [summary("1"), summary("2")], cursor: null }
        });
        await repository.load();

        await repository.delete("1");

        expect(deleted).toEqual(["1"]);
        expect(repository.chats.map(chat => chat.id)).toEqual(["2"]);
    });

    it("says why a read failed", async () => {
        const { repository } = setup({});

        const result = await repository.load();

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toBe("Listing failed.");
        expect(repository.error).toBe("Listing failed.");
        expect(repository.loading).toBe(false);
    });
    it("drops a read that a newer one replaced", async () => {
        const container = new Container();
        // The first `list` call fails, but only after the second one has already answered.
        let failFirst: (error: Error) => void = () => undefined;
        let calls = 0;
        const gateway: AiChatsGateway.Interface = {
            list() {
                calls++;
                if (calls === 1) {
                    return new Promise<AiChatsPage>((_, reject) => {
                        failFirst = reject;
                    });
                }
                return Promise.resolve({ chats: [summary("1")], cursor: null });
            },
            async get() {
                throw new Error("Not used.");
            },
            async delete() {
                return undefined;
            }
        };
        container.registerInstance(AiChatsGateway, gateway);
        container.register(AiChatsRepository);
        const repository = container.resolve(RepositoryAbstraction);

        const older = repository.load();
        await repository.load();
        failFirst(new Error("Listing failed."));
        await older;

        expect(repository.chats.map(chat => chat.id)).toEqual(["1"]);
        expect(repository.error).toBeNull();
        expect(repository.loading).toBe(false);
    });
});

/**
 * Through the real GraphQL gateway: the API's error envelope reaches the caller as the failed
 * `Result`, with its code, message and data unchanged.
 */
describe("AiChatsRepository errors", () => {
    const setupWithClient = (respond: () => unknown) => {
        const container = new Container();
        container.registerInstance(MainGraphQLClient, {
            execute: async () => respond()
        } as unknown as MainGraphQLClient.Interface);
        container.register(AiChatsGatewayImpl).inSingletonScope();
        container.register(AiChatsRepository).inSingletonScope();
        return container.resolve(RepositoryAbstraction);
    };

    it("fails a read with the API's error", async () => {
        const repository = setupWithClient(() => ({
            aiPowerUps: {
                getAiChat: {
                    data: null,
                    error: {
                        code: "AiPowerUps/AiChat/NotFound",
                        message: `Chat "c1" was not found.`,
                        data: { id: "c1" }
                    }
                }
            }
        }));

        const result = await repository.get("c1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("AiPowerUps/AiChat/NotFound")).toBe(true);
        if (result.error.is("AiPowerUps/AiChat/NotFound")) {
            expect(result.error.data.id).toBe("c1");
        }
        expect(result.error.message).toBe(`Chat "c1" was not found.`);
    });

    it("fails with NotFound when the API answers with no chat and no error", async () => {
        const repository = setupWithClient(() => ({
            aiPowerUps: { getAiChat: { data: null, error: null } }
        }));

        const result = await repository.get("c1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(AiChatNotFoundError);
        expect(result.error.is("AiPowerUps/AiChat/NotFound")).toBe(true);
    });

    it("keeps a chat whose delete failed", async () => {
        let listed = false;
        const repository = setupWithClient(() => {
            if (!listed) {
                listed = true;
                return {
                    aiPowerUps: {
                        listAiChats: {
                            data: [summary("1")],
                            meta: { cursor: null, hasMoreItems: false },
                            error: null
                        }
                    }
                };
            }
            throw new Error("Network error: Failed to fetch");
        });
        await repository.load();

        const result = await repository.delete("1");

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Core/Error/Unknown")).toBe(true);
        expect(result.error.message).toBe("Network error: Failed to fetch");
        expect(repository.chats.map(chat => chat.id)).toEqual(["1"]);
    });
});
