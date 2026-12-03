import { makeAutoObservable } from "mobx";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { AiChatNotFoundError } from "~/domain/aiChat/errors.js";
import { AiChatsGateway } from "./abstractions.js";
import { AiChatsRepository as RepositoryAbstraction } from "./abstractions.js";
import type { AiChat } from "./abstractions.js";
import type { AiChatSummary } from "./abstractions.js";
import type { AiChatsPage } from "./abstractions.js";

/**
 * Registered as a singleton, so the assistant and the chats panel see one list.
 *
 * Each mutation after an `await` is its own method, because `makeAutoObservable` makes those
 * actions and a bare assignment after an `await` would have left the one it started in.
 */
class AiChatsRepositoryImpl implements RepositoryAbstraction.Interface {
    chats: AiChatSummary[] = [];
    loading = false;
    error: string | null = null;
    private cursor: string | null = null;
    // Counts reads, so a read that a later one replaced cannot write its result over the newer one.
    private reads = 0;

    constructor(private gateway: AiChatsGateway.Interface) {
        makeAutoObservable<AiChatsRepositoryImpl, "gateway">(this, { gateway: false });
    }

    get hasMore(): boolean {
        return this.cursor !== null;
    }

    load(): Promise<Result<void, GatewayError>> {
        return this.read(undefined, true);
    }

    async loadMore(): Promise<Result<void, GatewayError>> {
        if (this.cursor === null || this.loading) {
            return Result.ok();
        }
        return this.read(this.cursor, false);
    }

    async get(id: string): Promise<Result<AiChat, RepositoryAbstraction.Error>> {
        let chat: AiChat | null;
        try {
            chat = await this.gateway.get(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        if (!chat) {
            return Result.fail(new AiChatNotFoundError(id));
        }

        return Result.ok(chat);
    }

    /*
     * The server lists chats by when they were created, so a chat saved again keeps its place. Only
     * a new chat goes first, which is also where the server puts it.
     */
    remember(chat: AiChatSummary): void {
        const known = this.chats.some(existing => existing.id === chat.id);
        if (!known) {
            this.chats = [chat, ...this.chats];
            return;
        }
        this.chats = this.chats.map(existing => (existing.id === chat.id ? chat : existing));
    }

    async delete(id: string): Promise<Result<void, GatewayError>> {
        try {
            await this.gateway.delete(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        this.remove(id);
        return Result.ok();
    }

    /*
     * `load()` can start while a read is still in flight, since opening the history view reads the
     * first page again. Only the newest read updates the list, `loading` and `error`; an older one
     * finishing late is dropped.
     */
    private async read(
        after: string | undefined,
        replace: boolean
    ): Promise<Result<void, GatewayError>> {
        const read = this.startReading();

        let page: AiChatsPage;
        try {
            page = await this.gateway.list(after);
        } catch (error) {
            const gatewayError = GatewayError.from(error);
            if (read === this.reads) {
                this.failReading(gatewayError.message);
            }
            return Result.fail(gatewayError);
        }

        if (read === this.reads) {
            this.addPage(page, replace);
        }
        return Result.ok();
    }

    private startReading(): number {
        this.loading = true;
        this.error = null;
        this.reads++;
        return this.reads;
    }

    private addPage(page: AiChatsPage, replace: boolean): void {
        if (replace) {
            this.chats = page.chats;
        } else {
            // A chat created since the first page shifts the server's pages, so the next can repeat one.
            const known = new Set(this.chats.map(chat => chat.id));
            const fresh = page.chats.filter(chat => !known.has(chat.id));
            this.chats = [...this.chats, ...fresh];
        }
        this.cursor = page.cursor;
        this.loading = false;
    }

    private failReading(message: string): void {
        this.error = message;
        this.loading = false;
    }

    private remove(id: string): void {
        this.chats = this.chats.filter(chat => chat.id !== id);
    }
}

export const AiChatsRepository = RepositoryAbstraction.createImplementation({
    implementation: AiChatsRepositoryImpl,
    dependencies: [AiChatsGateway]
});
