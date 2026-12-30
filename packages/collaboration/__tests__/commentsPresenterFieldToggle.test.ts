import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { CollaborationFeature } from "~/admin/features/feature.js";
import { CommentsPresenterFeature } from "~/admin/presentation/comments/feature.js";
import { CommentsPresenter } from "~/admin/presentation/comments/abstractions.js";
import type { CollabThread } from "~/admin/types.js";

const thread = (id: string, locator: string, resolved = false) => {
    return { id, locator, resolved, anchor: { exists: true } } as unknown as CollabThread;
};

// Only the GraphQL client is faked, so the real gateway and use cases run.
const createPresenter = (threads: CollabThread[]) => {
    const execute = async ({ query }: { query: string }) => {
        if (query.includes("listUsers")) {
            return { adminUsers: { listUsers: { data: [], error: null } } };
        }
        return { collaboration: { listCollabThreads: { data: threads, meta: null, error: null } } };
    };
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute } as MainGraphQLClient.Interface);
    CollaborationFeature.register(container);
    CommentsPresenterFeature.register(container);
    return container.resolve(CommentsPresenter);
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

    it("summarises how many fields have open threads", async () => {
        const wholeEntry = createPresenter([thread("t1", "")]);
        await wholeEntry.init("entry#1");
        expect(wholeEntry.vm.fieldSummary).toBe("");

        const oneField = createPresenter([thread("t1", "title"), thread("t2", "title")]);
        await oneField.init("entry#1");
        expect(oneField.vm.fieldSummary).toBe("across 1 field");

        const twoFields = createPresenter([thread("t1", "title"), thread("t2", "description")]);
        await twoFields.init("entry#1");
        expect(twoFields.vm.fieldSummary).toBe("across 2 fields");
    });

    it("a link to a resolved thread switches to the resolved view", async () => {
        const loaded = createPresenter([thread("t1", "title"), thread("t2", "title", true)]);
        await loaded.init("entry#1");
        loaded.openAndHighlight("t2");
        expect(loaded.vm.view).toBe("resolved");

        // The link can arrive before the threads have loaded.
        const early = createPresenter([thread("t2", "title", true)]);
        early.openAndHighlight("t2");
        await early.init("entry#1");
        expect(early.vm.view).toBe("resolved");
    });

    it("a link to an open thread, or a plain open, shows the open view", async () => {
        const presenter = createPresenter([thread("t1", "title")]);
        await presenter.init("entry#1");
        presenter.setView("resolved");

        presenter.openAndHighlight("t1");
        expect(presenter.vm.view).toBe("open");

        presenter.setView("resolved");
        presenter.openPanel();
        expect(presenter.vm.view).toBe("open");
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
