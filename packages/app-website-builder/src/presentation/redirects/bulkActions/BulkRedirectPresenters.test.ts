import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { Redirect } from "~/domain/Redirect/Redirect.js";
import { DeleteRedirectRepository } from "~/features/redirects/deleteRedirect/abstractions.js";
import { MoveRedirectRepository } from "~/features/redirects/moveRedirect/abstractions.js";
import { BulkDeleteRedirectsByIdsUseCase } from "~/features/redirects/bulkDeleteRedirectsByIds/BulkDeleteRedirectsByIdsUseCase.js";
import { BulkMoveRedirectsByIdsUseCase } from "~/features/redirects/bulkMoveRedirectsByIds/BulkMoveRedirectsByIdsUseCase.js";
import { BulkDeleteRedirectsPresenter as DeleteAbstraction } from "./abstractions.js";
import { BulkMoveRedirectsPresenter as MoveAbstraction } from "./abstractions.js";
import { BulkDeleteRedirectsPresenter } from "./BulkDeleteRedirectsPresenter.js";
import { BulkMoveRedirectsPresenter } from "./BulkMoveRedirectsPresenter.js";

const failure = new DomainError({
    code: "WebsiteBuilder/Redirect/NotAuthorizedError",
    message: "Not authorized!"
});

const redirect = (id: string) => Redirect.create({ id, redirectFrom: `/from-${id}` });

/*
 * A repository that fails for redirect `r1` and succeeds for the others. The presenters run the
 * real bulk use cases on top of it.
 */
function repositoryFailingForR1() {
    return {
        execute: vi.fn(async (params: { id: string }) => {
            return params.id === "r1" ? Result.fail(failure) : Result.ok();
        })
    };
}

const cases = [
    {
        name: "BulkDeleteRedirectsPresenter",
        message: "Redirect successfully deleted.",
        run: async () => {
            const container = new Container();
            const repository = repositoryFailingForR1();
            container.registerInstance(DeleteRedirectRepository, repository);
            container.register(BulkDeleteRedirectsByIdsUseCase);
            container.register(BulkDeleteRedirectsPresenter);
            const presenter = container.resolve(DeleteAbstraction);
            await presenter.execute([redirect("r1"), redirect("r2")]);
            return { repository, presenter };
        }
    },
    {
        name: "BulkMoveRedirectsPresenter",
        message: "Redirect successfully moved.",
        run: async () => {
            const container = new Container();
            const repository = repositoryFailingForR1();
            container.registerInstance(MoveRedirectRepository, repository);
            container.register(BulkMoveRedirectsByIdsUseCase);
            container.register(BulkMoveRedirectsPresenter);
            const presenter = container.resolve(MoveAbstraction);
            await presenter.execute([redirect("r1"), redirect("r2")], "folder-2");
            return { repository, presenter };
        }
    }
];

describe.each(cases)("$name", ({ run, message }) => {
    it("lists every redirect by the path it redirects from, a failed one with its error", async () => {
        const { repository, presenter } = await run();

        expect(repository.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.processing).toBe(false);
        expect(presenter.vm.results).toEqual([
            {
                id: "r1",
                title: "/from-r1",
                status: "failure",
                message: "Not authorized!",
                error: failure
            },
            { id: "r2", title: "/from-r2", status: "success", message }
        ]);
    });
});
