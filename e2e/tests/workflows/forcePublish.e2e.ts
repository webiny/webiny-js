import { afterAll } from "@e2e-dev/web";
import { afterEach } from "@e2e-dev/web";
import { beforeEach } from "@e2e-dev/web";
import { describe } from "@e2e-dev/web";
import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { captureApiSession } from "../../support/apiSession.ts";
import { waitForApiSession } from "../../support/apiSession.ts";
import type { ApiSession } from "../../support/apiSession.ts";
import { createTestModel } from "../../support/contentModel.ts";
import { deleteTestModel } from "../../support/contentModel.ts";
import type { TestModel } from "../../support/contentModel.ts";
import { createDraftEntry } from "../../support/entry.ts";
import { deleteEntryPermanently } from "../../support/entry.ts";
import { getEntryStatus } from "../../support/entry.ts";
import type { TestEntry } from "../../support/entry.ts";
import { openEntryForm } from "./support/entryForm.ts";
import { reviewBar } from "./support/entryForm.ts";
import { acceptEntryFormLeavePrompt } from "../../support/leavePrompt.ts";
import { recordPageErrorsFromNowOn } from "../../support/pageErrors.ts";
import { takePageErrors } from "../../support/pageErrors.ts";
import { cancelReviewsForDelete } from "./support/review.ts";
import { requestReview } from "./support/review.ts";
import { createReviewCast } from "./support/reviewCast.ts";
import { deleteReviewCast } from "./support/reviewCast.ts";
import { openReviewList } from "./support/reviewList.ts";
import type { ReviewCast } from "./support/reviewCast.ts";
import { createReviewWorkflow } from "./support/reviewWorkflow.ts";
import type { ReviewWorkflow } from "./support/reviewWorkflow.ts";
import { signInAs } from "../../support/signIn.ts";
import { deleteTestWorkflow } from "./support/workflow.ts";
import { savePublishingOverrides } from "./support/workflow.ts";
import { createRunId } from "../../support/createRunId.ts";

/*
 * A user on the Force publish list publishes an in-review entry from the entry form: the
 * confirmation names the consequence, the entry is published, and Content Reviews lists the review
 * as Force published. The list is tenant-wide, so the test clears it at the end.
 *
 * `wcp`: workflows and teams only exist on a licensed project.
 */
describe(
    "a listed user force publishes an in-review entry",
    { serial: true, session: "admin", tags: ["wcp", "workflows"] },
    () => {
        // Fresh per run, so earlier runs' data never matches.
        const runId = createRunId();
        const entryTitle = `E2E force publish ${runId}`;
        let admin: ApiSession | null = null;
        let model: TestModel | null = null;
        let cast: ReviewCast | null = null;
        let workflow: ReviewWorkflow | null = null;
        let entry: TestEntry | null = null;
        let listed = false;

        beforeEach(async ({ browser }) => {
            await recordPageErrorsFromNowOn(browser);
            await acceptEntryFormLeavePrompt(browser);
        });

        afterEach(async ({ browser }) => {
            expect(await takePageErrors(browser)).toEqual([]);
        });

        // Reviews cannot be deleted: the entry's review is cancelled so the entry can go.
        afterAll(async () => {
            if (!admin) {
                return;
            }
            const problems: (string | null)[] = [];
            if (listed) {
                problems.push(await savePublishingOverrides(admin, []));
            }
            if (model && entry) {
                problems.push(await cancelReviewsForDelete(admin, model, entry));
                problems.push(await deleteEntryPermanently(admin, model, entry));
            }
            if (workflow) {
                problems.push(await deleteTestWorkflow(admin, workflow.id));
            }
            if (model) {
                problems.push(await deleteTestModel(admin, model));
            }
            if (cast) {
                problems.push(...(await deleteReviewCast(admin, cast)));
            }
            const failed = problems.filter(Boolean);
            if (failed.length > 0) {
                throw new Error(`Cleanup failed: ${failed.join("; ")}`);
            }
        });

        test("the listed author force publishes the entry in review", async ({
            app,
            screen,
            browser
        }) => {
            const captured = await captureApiSession(browser);
            await app.open("/");
            admin = await waitForApiSession(captured);
            model = await createTestModel(admin, runId);
            cast = await createReviewCast(admin, runId);
            workflow = await createReviewWorkflow(admin, model, cast, runId);
            entry = await createDraftEntry(admin, model, entryTitle);
            const saved = await savePublishingOverrides(admin, [
                { userId: cast.author.id, app: "cms", targets: [model.modelId] }
            ]);
            expect(saved).toBeNull();
            listed = true;

            const author = await signInAs({ app, screen, browser }, cast.author);
            const requested = await requestReview(author, model, entry, entryTitle);
            expect(requested.errorCode).toBeNull();

            await openEntryForm(app, model, entry);
            await expect(reviewBar(browser).getByText("Step 1 of 3: Team A check")).toBeVisible();
            await expect(screen.getByRole("button", "Publish")).toBeEnabled();
            await screen.getByRole("button", "Publish").tap();

            const confirm = screen.getByRole("dialog", "Publish entry");
            await expect(
                confirm.getByText(
                    "This entry's review is not approved. Publishing now marks the review as force published."
                )
            ).toBeVisible();
            await confirm.getByRole("button", "Yes, publish!").tap();
            await expect(confirm).toBeHidden();

            // The dialog closes when the publish starts, not when it is stored.
            await expect.poll(() => getEntryStatus(admin!, model!, entry!)).toBe("published");
        });

        test("Content Reviews lists the review as Force published", async ({
            app,
            screen,
            browser
        }) => {
            await signInAs({ app, screen, browser }, cast!.author);
            await openReviewList(app, screen, "Requested by me", entryTitle, "All");

            // The state filter also reads "Force published", so the label is looked for in the row.
            const row = screen.getByRole("row", entryTitle, { exact: false });
            await expect(row.getByRole("link", entryTitle)).toBeVisible();
            await expect(row.getByText("Force published")).toBeVisible();
        });
    }
);
