import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Page } from "~/domain/Page/Page.js";
import { DuplicatePageUseCase } from "~/features/pages/duplicatePage/abstractions.js";
import { MovePageUseCase } from "~/features/pages/movePage/abstractions.js";
import { UnpublishPageUseCase } from "~/features/pages/unpublishPage/abstractions.js";
import {
    BulkDuplicatePresenter as DuplicateAbstraction,
    BulkMovePresenter as MoveAbstraction,
    BulkUnpublishPresenter as UnpublishAbstraction
} from "./abstractions.js";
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

const failure = new GatewayError({
    code: "WebsiteBuilder/Page/NotAuthorized",
    message: "Not authorized!"
});

/*
 * A use case that fails for the page with entry id `p1` and succeeds for the others.
 */
function useCaseFailingFor(entryId: string, value: unknown) {
    return {
        execute: vi.fn(async (params: { id: string }) =>
            params.id.startsWith(`${entryId}#`) ? Result.fail(failure) : Result.ok(value as any)
        )
    };
}

const cases = [
    {
        name: "BulkDuplicatePresenter",
        message: "Page successfully duplicated.",
        run: async () => {
            const container = new Container();
            const useCase = useCaseFailingFor("p1", page("copy"));
            container.registerInstance(DuplicatePageUseCase, useCase);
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
            const useCase = useCaseFailingFor("p1", undefined);
            container.registerInstance(MovePageUseCase, useCase);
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
            const useCase = useCaseFailingFor("p1", undefined);
            container.registerInstance(UnpublishPageUseCase, useCase);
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
