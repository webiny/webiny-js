import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { parse } from "graphql";
import type { OperationDefinitionNode } from "graphql";
import type { FieldNode } from "graphql";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { DeletePageGateway as GatewayAbstraction } from "./abstractions.js";
import { DeletePageGateway } from "./DeletePageGateway.js";

const blockedData = {
    model: "wb.page",
    action: "trash",
    reviews: [
        {
            reviewId: "review-1",
            model: "wb.page",
            targetId: "page-1",
            targetRevisionId: "page-1#0001",
            title: "Home page",
            stepPosition: 1,
            stepCount: 2,
            stepName: "Editor"
        }
    ]
};

function setup() {
    const client = { execute: vi.fn() };
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(DeletePageGateway).inSingletonScope();
    const gateway = container.resolve(GatewayAbstraction);
    return { client, gateway };
}

describe("DeletePageGateway", () => {
    it("resolves when the envelope has no error", async () => {
        const { client, gateway } = setup();
        client.execute.mockResolvedValue({
            websiteBuilder: { deletePage: { data: true, error: null } }
        });

        await expect(gateway.execute("page-1#0001", false)).resolves.toBeUndefined();

        expect(client.execute).toHaveBeenCalledTimes(1);
        const request = client.execute.mock.calls[0][0];
        expect(request.variables).toEqual({ id: "page-1#0001", permanently: false });
        expect(request.query).toMatch(/error\s*\{\s*code\s*data\s*message\s*\}/);
    });

    it("throws a GatewayError carrying the code, data and message of the envelope error", async () => {
        const { client, gateway } = setup();
        client.execute.mockResolvedValue({
            websiteBuilder: {
                deletePage: {
                    data: null,
                    error: {
                        message:
                            "This content has a review in progress. Trashing it cancels the review.",
                        code: "Workflows/Review/ActiveReviewOnTrash",
                        data: blockedData
                    }
                }
            }
        });

        const error = await gateway.execute("page-1#0001", false).catch(e => e);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.message).toBe(
            "This content has a review in progress. Trashing it cancels the review."
        );
        expect(error.code).toBe("Workflows/Review/ActiveReviewOnTrash");
        expect(error.data).toEqual(blockedData);
    });

    it("falls back to the default message when the server sends none", async () => {
        const { client, gateway } = setup();
        client.execute.mockResolvedValue({
            websiteBuilder: {
                deletePage: { data: null, error: { message: "", code: "Some/Code", data: null } }
            }
        });

        const error = await gateway.execute("page-1#0001", false).catch(e => e);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("The operation failed.");
        expect(error.code).toBe("Some/Code");
    });

    it("turns a client failure into a GatewayError with the original message", async () => {
        const { client, gateway } = setup();
        client.execute.mockRejectedValue(new Error("Network down"));

        const error = await gateway.execute("page-1#0001", false).catch(e => e);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("Core/Error/Unknown");
        expect(error.message).toBe("Network down");
    });

    // Regression: the mutation used to declare only `$id`, so `permanently` was sent as a variable
    // but never reached `deletePage`, and the API always trashed the page.
    it.each([true, false])(
        "forwards permanently: %s to the deletePage mutation",
        async permanently => {
            const { client, gateway } = setup();
            client.execute.mockResolvedValue({
                websiteBuilder: { deletePage: { data: true, error: null } }
            });

            await gateway.execute("page-1#0001", permanently);

            const { query, variables } = client.execute.mock.calls[0][0];
            expect(variables).toEqual({ id: "page-1#0001", permanently });
            const operation = parse(query).definitions[0] as OperationDefinitionNode;
            expect(operation.variableDefinitions?.map(def => def.variable.name.value)).toEqual([
                "id",
                "permanently"
            ]);
            const websiteBuilder = operation.selectionSet.selections[0] as FieldNode;
            const deletePage = websiteBuilder.selectionSet!.selections[0] as FieldNode;
            expect(deletePage.arguments?.map(arg => arg.name.value)).toEqual(["id", "permanently"]);
        }
    );
});
