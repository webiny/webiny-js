import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { Page } from "~/domain/Page/Page.js";
import { PageActionCancelledError } from "~/domain/Page/errors.js";
import { DeletePageRepository } from "~/features/pages/deletePage/abstractions.js";
import { BulkDeletePagesByIdsUseCase as BulkDeleteAbstraction } from "~/features/pages/bulkDeletePagesByIds/abstractions.js";
import { BulkDeletePagesByIdsUseCase } from "~/features/pages/bulkDeletePagesByIds/BulkDeletePagesByIdsUseCase.js";
import { BulkDeletePresenter as Abstraction } from "./abstractions.js";
import { BulkDeletePresenter } from "./BulkDeletePresenter.js";

function page(entryId: string): Page {
    return Page.create({
        id: `${entryId}#0001`,
        entryId,
        properties: { title: `Title ${entryId}` }
    });
}

/*
 * The real presenter and bulk delete use case, with only the repository mocked.
 */
function setup(failures: Record<string, DeletePageRepository.Error> = {}) {
    const container = new Container();
    const repository = {
        execute: vi.fn(async (target: Page, _permanently: boolean): DeletePageRepository.Return => {
            const error = failures[target.id.split("#")[0]];
            return error ? Result.fail(error) : Result.ok();
        })
    };
    container.registerInstance(DeletePageRepository, repository);
    container.register(BulkDeletePagesByIdsUseCase);
    container.register(BulkDeletePresenter);

    return { repository, presenter: container.resolve(Abstraction) };
}

describe("BulkDeletePresenter", () => {
    it("deletes every page and reports each as a success", async () => {
        const { repository, presenter } = setup();

        await presenter.execute([page("p1"), page("p2")]);

        expect(repository.execute).toHaveBeenCalledTimes(2);
        expect(repository.execute.mock.calls[0][0].id).toBe("p1#0001");
        // The page list moves pages to the trash bin; it never deletes them for good.
        expect(repository.execute.mock.calls[0][1]).toBe(false);
        expect(presenter.vm.results.map(result => result.status)).toEqual(["success", "success"]);
    });

    it("reports a page whose delete a decorator cancelled as not deleted", async () => {
        // A cancelled page comes from a decorator of the bulk use case (e.g. a review in progress).
        const container = new Container();
        container.registerInstance(BulkDeleteAbstraction, {
            execute: vi.fn(async () =>
                Result.ok({
                    items: [
                        { id: "p1#0001", result: Result.fail(new PageActionCancelledError()) },
                        { id: "p2#0001", result: Result.ok() }
                    ]
                })
            )
        });
        container.register(BulkDeletePresenter);
        const presenter = container.resolve(Abstraction);

        await presenter.execute([page("p1"), page("p2")]);

        const [first, second] = presenter.vm.results;
        expect(first).toMatchObject({
            title: "Title p1",
            status: "failure",
            message: "The page was not deleted."
        });
        expect(second.status).toBe("success");
    });

    it("reports a failed delete with its id and the API's error, and continues with the rest", async () => {
        const failure = new DomainError({
            code: "WebsiteBuilder/Page/NotAuthorized",
            message: "Not authorized!"
        });
        const { repository, presenter } = setup({ p1: failure });

        await presenter.execute([page("p1"), page("p2")]);

        expect(repository.execute).toHaveBeenCalledTimes(2);
        const [first, second] = presenter.vm.results;
        expect(first).toMatchObject({
            id: "p1#0001",
            title: "Title p1",
            status: "failure",
            message: "Not authorized!",
            error: failure
        });
        expect(second.status).toBe("success");
    });
});
