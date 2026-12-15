import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { storeWorkflow } from "~tests/api/__workflows/workflow.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { getAuthorModel } from "~tests/api/__helpers/entries.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";
import { createContextHandler } from "~tests/api/__handler/context.js";

describe("filtering CMS entries by system.workflow", () => {
    it("lists only the entries in the matching review state", async () => {
        const { context } = createContextHandler();
        const admin = await context();
        expectOk(await storeWorkflow(admin));
        const inReview = await createAuthorEntry(admin, { name: "Ann" });
        await createAuthorEntry(admin, { name: "Bob" });
        await requestEntryReview(admin, inReview);

        const model = await getAuthorModel(admin);
        const list = admin.container.resolve(ListLatestEntriesUseCase);

        const byReviewState = expectOk(
            await list.execute(model, {
                where: { system: { workflow: { reviewState: "inProgress" } } }
            })
        );
        expect(byReviewState.entries.map(entry => entry.id)).toEqual([inReview.id]);

        const byWorkflow = expectOk(
            await list.execute(model, {
                where: { system: { workflow: { workflowId_in: ["workflow-1"] } } }
            })
        );
        expect(byWorkflow.entries.map(entry => entry.id)).toEqual([inReview.id]);
    });
});
