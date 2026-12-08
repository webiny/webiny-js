import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { ModelNotFoundError } from "~/domain/contentModel/errors.js";
import { GetModelUseCase } from "~/features/model/getModel/abstractions.js";
import { GetEntryUseCase } from "~/features/contentEntry/getEntry/abstractions.js";
import { LivePreviewPresenter as Abstraction } from "./abstractions.js";
import { LivePreviewPresenter } from "./LivePreviewPresenter.js";

const setup = () => {
    const getModel = vi.fn(async ({ modelId }: { modelId: string }) => {
        if (modelId === "removed") {
            return Result.fail(new ModelNotFoundError(modelId));
        }
        return Result.ok({ modelId, fields: [] });
    });
    const getEntry = vi.fn(async ({ id }: { id: string }) => {
        if (id === "missing#0001") {
            return Result.fail(new EntryNotFoundError(id));
        }
        return Result.ok({ id, values: { slug: "baker" } });
    });

    const container = new Container();
    container.registerInstance(GetModelUseCase, {
        execute: getModel
    } as unknown as GetModelUseCase.Interface);
    container.registerInstance(GetEntryUseCase, {
        execute: getEntry
    } as unknown as GetEntryUseCase.Interface);
    container.register(LivePreviewPresenter);

    return { presenter: container.resolve(Abstraction), getModel, getEntry };
};

describe("LivePreviewPresenter", () => {
    it("should load each referenced entry once and expose its values", async () => {
        const { presenter, getEntry } = setup();
        const ref = { id: "loc1#0001", modelId: "location" };

        presenter.loadRefValues([ref]);
        presenter.loadRefValues([ref]);

        await vi.waitFor(() => {
            expect(presenter.vm.refValues[ref.id]).toEqual({ slug: "baker" });
        });
        expect(getEntry).toHaveBeenCalledTimes(1);
        expect(getEntry).toHaveBeenCalledWith({
            model: { modelId: "location", fields: [] },
            id: ref.id
        });
    });

    it("should mark a ref that fails to load and not request it again", async () => {
        const { presenter, getEntry } = setup();
        const ref = { id: "missing#0001", modelId: "location" };

        presenter.loadRefValues([ref]);

        await vi.waitFor(() => {
            expect(presenter.vm.refValues[ref.id]).toBeNull();
        });

        presenter.loadRefValues([ref]);
        expect(getEntry).toHaveBeenCalledTimes(1);
    });

    it("should mark a ref whose model can't be loaded without reading the entry", async () => {
        const { presenter, getEntry } = setup();
        const ref = { id: "loc1#0001", modelId: "removed" };

        presenter.loadRefValues([ref]);

        await vi.waitFor(() => {
            expect(presenter.vm.refValues[ref.id]).toBeNull();
        });
        expect(getEntry).not.toHaveBeenCalled();
    });
});
