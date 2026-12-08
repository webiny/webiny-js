import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { ExperimentsEditorPresenterFeature } from "./feature.js";

const errorEnvelope = (code: string, message: string) => ({ data: null, error: { code, message } });

const createPresenter = (respond: (query: string) => unknown) => {
    const client = {
        execute: vi.fn(async ({ query }: { query: string }) => respond(query))
    };
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client as any);
    ExperimentsEditorPresenterFeature.register(container);
    return ExperimentsEditorPresenterFeature.resolve(container).presenter;
};

describe("ExperimentsEditorPresenter", () => {
    it("lists no experiments when listing them fails", async () => {
        const presenter = createPresenter(() => ({
            websiteBuilder: {
                listExperiments: errorEnvelope("WebsiteBuilder/Experiment/NotAuthorized", "No.")
            }
        }));

        presenter.init("page#0001");
        await presenter.reload();

        expect(presenter.vm.experiments).toEqual([]);
    });

    it("rejects with the API's error when activating fails", async () => {
        const presenter = createPresenter(() => ({
            websiteBuilder: {
                startExperiment: errorEnvelope(
                    "WebsiteBuilder/Experiment/AlreadyActive",
                    "An experiment is already active on this revision."
                )
            }
        }));

        const error = await presenter.activate("exp#0001").catch(error => error);

        expect(error.code).toBe("WebsiteBuilder/Experiment/AlreadyActive");
        expect(error.message).toBe("An experiment is already active on this revision.");
    });

    it("returns null for a variant that doesn't exist", async () => {
        const presenter = createPresenter(() => ({
            websiteBuilder: { getVariant: { data: null, error: null } }
        }));

        expect(await presenter.getVariant("variant#0001")).toBeNull();
    });

    it("deletes the experiment even when its variants can't be listed", async () => {
        const presenter = createPresenter(query => {
            if (query.includes("ListVariants")) {
                return {
                    websiteBuilder: { listVariants: errorEnvelope("Core/Error/Unknown", "Down.") }
                };
            }
            return { websiteBuilder: { deleteExperiment: { data: true, error: null } } };
        });

        expect(await presenter.deleteExperiment("exp#0001")).toBe(true);
    });
});
