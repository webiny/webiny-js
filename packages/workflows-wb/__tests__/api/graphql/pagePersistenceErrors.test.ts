import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { asGraphQLUser } from "~tests/api/__helpers/graphql.js";
import { LIST_WORKFLOWS } from "~tests/api/__helpers/graphql.js";
import { failListWorkflows } from "~tests/api/__helpers/FailingListWorkflows.js";
import { captureLoggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";

const RAW = "Storage is down.";

describe("WB workflows GraphQL storage failures", () => {
    beforeEach(() => {
        loggedErrors.length = 0;
    });

    it("returns the fixed message and logs the storage error on the server", async () => {
        const admin = asGraphQLUser({ legacyPlugins: [failListWorkflows, captureLoggedErrors] });

        const body = await admin.run(LIST_WORKFLOWS);
        const envelope = body.data.websiteBuilder.listWebsiteBuilderPageWorkflows;

        expect(envelope.data).toBeNull();
        expect(envelope.error).toEqual({
            code: "Workflows/Workflow/PersistenceError",
            message: "The workflow could not be read or saved.",
            data: { cause: {} }
        });
        expect(JSON.stringify(body)).not.toContain(RAW);
        const logged = loggedErrors.find(entry => entry.fields.err instanceof Error);
        const cause = logged?.fields.err as Error | undefined;
        expect(cause?.message).toBe(RAW);
        expect(cause?.stack).toContain(RAW);
    });
});
