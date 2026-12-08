import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { Page } from "~/domain/Page/Page.js";
import { DuplicatePageRepository } from "~/features/pages/duplicatePage/abstractions.js";
import { MovePageRepository } from "~/features/pages/movePage/abstractions.js";
import { UnpublishPageRepository } from "~/features/pages/unpublishPage/abstractions.js";
import { BulkDuplicatePagesByIdsUseCase } from "~/features/pages/bulkDuplicatePagesByIds/BulkDuplicatePagesByIdsUseCase.js";
import { BulkMovePagesByIdsUseCase } from "~/features/pages/bulkMovePagesByIds/BulkMovePagesByIdsUseCase.js";
import { BulkUnpublishPagesByIdsUseCase } from "~/features/pages/bulkUnpublishPagesByIds/BulkUnpublishPagesByIdsUseCase.js";
import { BulkDuplicatePresenter as DuplicateAbstraction } from "./abstractions.js";
import { BulkMovePresenter as MoveAbstraction } from "./abstractions.js";
import { BulkUnpublishPresenter as UnpublishAbstraction } from "./abstractions.js";
import { BulkDuplicatePresenter } from "./BulkDuplicatePresenter.js";
import { BulkMovePresenter } from "./BulkMovePresenter.js";
import { BulkUnpublishPresenter } from "./BulkUnpublishPresenter.js";

function page(entryId: string): Page {
    return Page.create({
        id: `${entryId}#0001`,
        entryId,
        properties: { title: `Title ${entryId}` }
    });
}

const failure = new DomainError({
    code: "WebsiteBuilder/Page/NotAuthorized",
    message: "Not authorized!"
});

/*
 * A repository that fails for the page with entry id `entryId` and succeeds for the others. The
 * presenters run the real bulk use cases on top of it. Publish, unpublish, delete and duplicate
 * repositories take a `Page`; move takes the id.
 */
function repositoryFailingFor(entryId: string, value: unknown) {
    return {
        execute: vi.fn(async (target: Page | string, ..._rest: unknown[]) => {
            const id = typeof target === "string" ? target : target.id;
            return id.startsWith(`${entryId}#`) ? Result.fail(failure) : Result.ok(value as any);
        })
    };
}

const cases = [
    {
        name: "BulkDuplicatePresenter",
        message: "Page successfully duplicated.",
        run: async () => {
            const container = new Container();
            const useCase = repositoryFailingFor("p1", page("copy"));
            container.registerInstance(DuplicatePageRepository, useCase);
            container.register(BulkDuplicatePagesByIdsUseCase);
            container.register(BulkDuplicatePresenter);
            const presenter = container.resolve(DuplicateAbstraction);
            await presenter.execute([page("p1"), page("p2")]);
            return { useCase, presenter };
        }
    },
    {
        name: "BulkMovePresenter",
        message: "Page successfully moved.",
        run: async () => {
            const container = new Container();
            const useCase = repositoryFailingFor("p1", undefined);
            container.registerInstance(MovePageRepository, useCase);
            container.register(BulkMovePagesByIdsUseCase);
            container.register(BulkMovePresenter);
            const presenter = container.resolve(MoveAbstraction);
            await presenter.execute([page("p1"), page("p2")], "folder-2");
            return { useCase, presenter };
        }
    },
    {
        name: "BulkUnpublishPresenter",
        message: "Page successfully unpublished.",
        run: async () => {
            const container = new Container();
            const useCase = repositoryFailingFor("p1", undefined);
            container.registerInstance(UnpublishPageRepository, useCase);
            container.register(BulkUnpublishPagesByIdsUseCase);
            container.register(BulkUnpublishPresenter);
            const presenter = container.resolve(UnpublishAbstraction);
            await presenter.execute([page("p1"), page("p2")]);
            return { useCase, presenter };
        }
    }
];

describe.each(cases)("$name", ({ run, message }) => {
    it("reports a failed page with its id and the API's error, and continues with the rest", async () => {
        const { useCase, presenter } = await run();

        expect(useCase.execute).toHaveBeenCalledTimes(2);
        const [first, second] = presenter.vm.results;
        expect(first).toMatchObject({
            id: "p1#0001",
            title: "Title p1",
            status: "failure",
            message: "Not authorized!",
            error: failure
        });
        expect(second).toMatchObject({
            id: "p2#0001",
            title: "Title p2",
            status: "success",
            message
        });
    });
});
