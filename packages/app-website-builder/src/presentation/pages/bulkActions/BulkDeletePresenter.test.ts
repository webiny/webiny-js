import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Page } from "~/domain/Page/Page.js";
import { PageActionCancelledError } from "~/domain/Page/errors.js";
import { DeletePageUseCase } from "~/features/pages/deletePage/abstractions.js";
import { BulkDeletePresenter as Abstraction } from "./abstractions.js";
import { BulkDeletePresenter } from "./BulkDeletePresenter.js";

function page(entryId: string): Page {
    return Page.create({
        id: `${entryId}#0001`,
        entryId,
        properties: { title: `Title ${entryId}` }
    });
}

function setup(failures: Record<string, DeletePageUseCase.Error> = {}) {
    const container = new Container();
    const deletePage = {
        execute: vi.fn(async (params: { id: string }): DeletePageUseCase.Return => {
            const error = failures[params.id.split("#")[0]];
            return error ? Result.fail(error) : Result.ok();
        })
    };
    container.registerInstance(DeletePageUseCase, deletePage);
    container.register(BulkDeletePresenter);

    return { deletePage, presenter: container.resolve(Abstraction) };
}

describe("BulkDeletePresenter", () => {
    it("deletes every page and reports each as a success", async () => {
        const { deletePage, presenter } = setup();

        await presenter.execute([page("p1"), page("p2")]);

        expect(deletePage.execute).toHaveBeenCalledTimes(2);
        expect(deletePage.execute).toHaveBeenCalledWith({ id: "p1#0001", permanently: false });
        expect(presenter.vm.results.map(result => result.status)).toEqual(["success", "success"]);
    });

    it("reports a page whose delete was cancelled as not deleted and continues with the rest", async () => {
        const { deletePage, presenter } = setup({ p1: new PageActionCancelledError() });

        await presenter.execute([page("p1"), page("p2"), page("p3")]);

        expect(deletePage.execute).toHaveBeenCalledTimes(3);
        const byTitle = Object.fromEntries(
            presenter.vm.results.map(result => [result.title, result])
        );
        expect(byTitle["Title p1"].status).toBe("failure");
        expect(byTitle["Title p1"].message).toBe("The page was not deleted.");
        expect(byTitle["Title p2"].status).toBe("success");
        expect(byTitle["Title p3"].status).toBe("success");
    });

    it("reports a failed delete with its id and the API's error, and continues with the rest", async () => {
        const failure = new GatewayError({
            code: "WebsiteBuilder/Page/NotAuthorized",
            message: "Not authorized!"
        });
        const { deletePage, presenter } = setup({ p1: failure });

        await presenter.execute([page("p1"), page("p2")]);

        expect(deletePage.execute).toHaveBeenCalledTimes(2);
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
