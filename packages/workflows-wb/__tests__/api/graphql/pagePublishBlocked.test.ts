import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage } from "~tests/api/__helpers/pages.js";
import { requestPageReview } from "~tests/api/__helpers/engine.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { WB_PUBLISHER_WITHOUT_FORCE_PUBLISH } from "~tests/api/__helpers/identities.js";
import { asGraphQLUser } from "~tests/api/__helpers/graphql.js";

const PUBLISH_PAGE = `
    mutation PublishPage($id: ID!) {
        websiteBuilder {
            publishPage(id: $id) {
                data {
                    id
                    status
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

describe("publishPage on /graphql with a pages workflow", () => {
    it("returns the publish-blocked code and data from publishPage", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        const page = await createPage(admin, { title: "Page A" });
        const unreviewed = await createPage(admin, { title: "Page B" });
        await requestPageReview(admin, page);
        const user = asGraphQLUser({ permissions: WB_PUBLISHER_WITHOUT_FORCE_PUBLISH });

        const inReview = await user.run(PUBLISH_PAGE, { id: page.id });
        const withoutReview = await user.run(PUBLISH_PAGE, { id: unreviewed.id });

        expect(inReview.data.websiteBuilder.publishPage.data).toBeNull();
        expect(inReview.data.websiteBuilder.publishPage.error).toMatchObject({
            code: "Workflows/Review/PublishBlocked",
            data: {
                model: "wb.page",
                targetRevisionId: page.id,
                workflowId: "wb-workflow",
                reviewState: "inProgress"
            }
        });
        expect(withoutReview.data.websiteBuilder.publishPage.error).toEqual({
            code: "Workflows/Review/PublishBlocked",
            message:
                "This content can only be published after its review is approved. Request a review first.",
            data: {
                model: "wb.page",
                targetRevisionId: unreviewed.id,
                workflowId: "wb-workflow",
                reviewState: null
            }
        });
    });
});
