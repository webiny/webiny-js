import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { CommentsPresenter } from "~/admin/presentation/comments/CommentsPresenter.js";
import { CommentsPresenter as Abstraction } from "~/admin/presentation/comments/abstractions.js";
import { CollaborationApi } from "~/admin/features/api/abstractions.js";
import type { CollabThread } from "~/admin/types.js";

const thread = (id: string, locator: string, resolved = false) => {
    return { id, locator, resolved, anchor: { exists: true } } as unknown as CollabThread;
};

const createPresenter = (threads: CollabThread[]) => {
    const container = new Container();
    container.registerInstance(CollaborationApi, {
        listThreads: async () => ({ items: threads }),
        listMentionableUsers: async () => []
    } as unknown as CollaborationApi.Interface);
    container.register(CommentsPresenter);
    return container.resolve(Abstraction);
};

describe("CommentsPresenter field toggle", () => {
    it("counts open threads per field locator", async () => {
        const presenter = createPresenter([
            thread("t1", "title"),
            thread("t2", "title"),
            thread("t3", "description"),
            thread("t4", "title", true)
        ]);
        await presenter.init("entry#1");

        expect(presenter.vm.threadCountByLocator).toEqual({ title: 2, description: 1 });
    });

    it("toggleField opens the panel filtered to the field, then closes it", () => {
        const presenter = createPresenter([]);

        presenter.toggleField("title");
        expect(presenter.vm.isOpen).toBe(true);
        expect(presenter.vm.openFieldLocator).toBe("title");

        presenter.toggleField("title");
        expect(presenter.vm.isOpen).toBe(false);
        expect(presenter.vm.openFieldLocator).toBe(null);
    });

    it("toggleField on another field switches the filter instead of closing", () => {
        const presenter = createPresenter([]);

        presenter.toggleField("title");
        presenter.toggleField("description");

        expect(presenter.vm.isOpen).toBe(true);
        expect(presenter.vm.openFieldLocator).toBe("description");
    });

    it("an unfiltered open panel has no open field", () => {
        const presenter = createPresenter([]);

        presenter.openPanel();

        expect(presenter.vm.openFieldLocator).toBe(null);
    });
});
