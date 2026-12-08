import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { CollaborationFeature } from "~/admin/features/feature.js";
import { ListThreadsUseCase } from "~/admin/features/listThreads/abstractions.js";
import { CreateThreadUseCase } from "~/admin/features/createThread/abstractions.js";
import { ReplyToThreadUseCase } from "~/admin/features/replyToThread/abstractions.js";
import { ResolveThreadUseCase } from "~/admin/features/resolveThread/abstractions.js";
import { ReopenThreadUseCase } from "~/admin/features/reopenThread/abstractions.js";
import { DeleteThreadUseCase } from "~/admin/features/deleteThread/abstractions.js";
import { UpdateMessageUseCase } from "~/admin/features/updateMessage/abstractions.js";
import { DeleteMessageUseCase } from "~/admin/features/deleteMessage/abstractions.js";
import { ListMentionableUsersUseCase } from "~/admin/features/listMentionableUsers/abstractions.js";
import { CommentsPresenterFeature } from "~/admin/presentation/comments/feature.js";
import { CommentsPresenter } from "~/admin/presentation/comments/abstractions.js";
import { CollabMessageNotFoundError } from "~/admin/domain/errors.js";
import { CollabThreadNotFoundError } from "~/admin/domain/errors.js";

type Answer = Record<string, { data?: unknown; meta?: unknown; error?: unknown }>;

/**
 * Answers every GraphQL request with the envelope of whichever operation it names, or throws the
 * given error. Only the client is faked, so the real gateway runs.
 */
function setup(answers: Answer = {}, thrown?: unknown) {
    const execute = vi.fn(async ({ query }: { query: string }) => {
        if (thrown) {
            throw thrown;
        }
        const field = Object.keys(answers).find(name =>
            new RegExp(`\\b${name}\\s*[({]`).test(query)
        );
        if (!field) {
            throw new Error(`No answer for query: ${query}`);
        }
        const envelope = { data: null, error: null, ...answers[field] };
        return field === "listUsers"
            ? { adminUsers: { listUsers: envelope } }
            : { collaboration: { [field]: envelope } };
    });

    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute } as MainGraphQLClient.Interface);
    CollaborationFeature.register(container);
    CommentsPresenterFeature.register(container);

    return {
        container,
        listThreads: container.resolve(ListThreadsUseCase),
        createThread: container.resolve(CreateThreadUseCase),
        replyToThread: container.resolve(ReplyToThreadUseCase),
        resolveThread: container.resolve(ResolveThreadUseCase),
        reopenThread: container.resolve(ReopenThreadUseCase),
        deleteThread: container.resolve(DeleteThreadUseCase),
        updateMessage: container.resolve(UpdateMessageUseCase),
        deleteMessage: container.resolve(DeleteMessageUseCase),
        listMentionableUsers: container.resolve(ListMentionableUsersUseCase),
        presenter: container.resolve(CommentsPresenter)
    };
}

const thread = {
    id: "thread-1",
    resolved: true,
    locator: "",
    anchor: { exists: true },
    messages: []
};

const notAuthorized = {
    code: "Collaboration/Thread/NotAuthorized",
    message: "Not authorized to access this collaboration thread."
};

const where = { contentType: "cms-entry", contentId: "entry-1" };

describe("Collaboration use cases", () => {
    it("lists threads", async () => {
        const { listThreads } = setup({
            listCollabThreads: {
                data: [thread],
                meta: { totalCount: 1, hasMoreItems: false, cursor: null }
            }
        });

        const result = await listThreads.execute({ where });

        expect(result.isOk()).toBe(true);
        expect(result.value.items).toEqual([thread]);
        expect(result.value.meta.totalCount).toBe(1);
    });

    it("fails with the API's code and message when listing is refused", async () => {
        const { listThreads } = setup({ listCollabThreads: { error: notAuthorized } });

        const result = await listThreads.execute({ where });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Collaboration/Thread/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe(notAuthorized.message);
    });

    it("fails with the default code when the request never gets an answer", async () => {
        const { listThreads } = setup({}, new Error("Network error: Failed to fetch"));

        const result = await listThreads.execute({ where });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });

    it("fails with the API's validation error and data when creating a thread", async () => {
        const { createThread } = setup({
            createCollabThread: {
                error: {
                    code: "Collaboration/Anchor/NotFound",
                    message: "Could not resolve anchor.",
                    data: { contentType: "cms-entry", locator: "title" }
                }
            }
        });

        const result = await createThread.execute({
            contentType: "cms-entry",
            contentId: "entry-1",
            locator: "title",
            type: "note",
            body: "Hello"
        });

        expect(result.isFail()).toBe(true);
        if (result.error.is("Collaboration/Anchor/NotFound")) {
            expect(result.error.data.locator).toBe("title");
        } else {
            throw new Error("Expected Collaboration/Anchor/NotFound");
        }
    });

    it.each([
        ["resolveThread", "resolveCollabThread"],
        ["reopenThread", "reopenCollabThread"]
    ] as const)(
        "%s fails with Thread/NotFound when the API returns no thread",
        async (name, field) => {
            const useCases = setup({ [field]: { data: null } });

            const result = await useCases[name].execute({ id: "thread-1" });

            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(CollabThreadNotFoundError);
            expect(result.error.is("Collaboration/Thread/NotFound")).toBe(true);
            if (result.error.is("Collaboration/Thread/NotFound")) {
                expect(result.error.data.id).toBe("thread-1");
            }
        }
    );

    it("replyToThread fails with Thread/NotFound when the API returns no message", async () => {
        const { replyToThread } = setup({ replyToCollabThread: { data: null } });

        const result = await replyToThread.execute({ threadId: "thread-1", body: "Hi" });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(CollabThreadNotFoundError);
    });

    it("updateMessage fails with Message/NotFound when the API returns no message", async () => {
        const { updateMessage } = setup({ updateCollabMessage: { data: null } });

        const result = await updateMessage.execute({
            threadId: "thread-1",
            messageId: "message-1",
            body: "Edited"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(CollabMessageNotFoundError);
        if (result.error.is("Collaboration/Message/NotFound")) {
            expect(result.error.data).toEqual({ threadId: "thread-1", messageId: "message-1" });
        }
    });

    it.each([
        ["deleteThread", "deleteCollabThread", { id: "thread-1" }],
        ["deleteMessage", "deleteCollabMessage", { threadId: "thread-1", messageId: "message-1" }]
    ] as const)("%s returns the API's error", async (name, field, params) => {
        const useCases = setup({ [field]: { error: notAuthorized } });

        const result = await useCases[name].execute(params as never);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Collaboration/Thread/NotAuthorized")).toBe(true);
    });

    it("listMentionableUsers returns the API's error", async () => {
        const { listMentionableUsers } = setup({
            listUsers: { error: { code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" } }
        });

        const result = await listMentionableUsers.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.is("SECURITY_NOT_AUTHORIZED")).toBe(true);
    });
});

describe("CommentsPresenter", () => {
    it("shows the API's message when the threads fail to load", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        const { presenter } = setup({
            listCollabThreads: { error: notAuthorized },
            listUsers: { data: [] }
        });

        await presenter.init("entry-1");

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.error).toBe(notAuthorized.message);
    });

    it("rejects with the API's error when resolving a thread fails, and keeps the thread", async () => {
        const { presenter } = setup({
            listCollabThreads: { data: [{ ...thread, resolved: false }] },
            listUsers: { data: [] },
            resolveCollabThread: { error: notAuthorized }
        });
        await presenter.init("entry-1");

        await expect(presenter.resolve("thread-1")).rejects.toMatchObject({
            code: notAuthorized.code
        });
        expect(presenter.vm.threads.map(item => item.id)).toEqual(["thread-1"]);
    });
});
