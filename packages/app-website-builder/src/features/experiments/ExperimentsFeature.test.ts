import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { ExperimentsFeature } from "./feature.js";
import { StartExperimentUseCase } from "./startExperiment/abstractions.js";
import { GetVariantUseCase } from "./getVariant/abstractions.js";
import { ListExperimentsUseCase } from "./listExperiments/abstractions.js";

const createContainer = (response: unknown) => {
    const client = { execute: vi.fn().mockResolvedValue(response) };
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client as any);
    ExperimentsFeature.register(container);
    return { container, client };
};

describe("Experiments use cases through the GraphQL gateway", () => {
    it("fail with the API's error, keeping its code and data", async () => {
        const { container } = createContainer({
            websiteBuilder: {
                startExperiment: {
                    data: null,
                    error: {
                        code: "WebsiteBuilder/Experiment/AlreadyActive",
                        message: "An experiment is already active on this revision.",
                        data: { revisionId: "page#0001" }
                    }
                }
            }
        });

        const result = await container.resolve(StartExperimentUseCase).execute("exp#0001");

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            const error = result.error;
            expect(error.is("WebsiteBuilder/Experiment/AlreadyActive")).toBe(true);
            if (error.is("WebsiteBuilder/Experiment/AlreadyActive")) {
                expect(error.data).toEqual({ revisionId: "page#0001" });
            }
            expect(error.message).toBe("An experiment is already active on this revision.");
        }
    });

    it("fail with Core/Error/Unknown when the client throws", async () => {
        const { container, client } = createContainer(null);
        client.execute.mockRejectedValue(new Error("Network error: failed to fetch"));

        const result = await container.resolve(ListExperimentsUseCase).execute("page");

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("Core/Error/Unknown")).toBe(true);
            expect(result.error.message).toBe("Network error: failed to fetch");
        }
    });

    it("fail with VariantNotFoundError when the API returns no variant", async () => {
        const { container, client } = createContainer({
            websiteBuilder: { getVariant: { data: null, error: null } }
        });

        const result = await container.resolve(GetVariantUseCase).execute("variant#0001");

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("WebsiteBuilder/Variant/NotFound")).toBe(true);
            expect(result.error.data).toEqual({ id: "variant#0001" });
        }
        expect(client.execute.mock.calls[0][0].variables).toEqual({ id: "variant#0001" });
    });
});
