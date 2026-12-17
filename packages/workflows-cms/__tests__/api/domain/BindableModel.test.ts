import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CMS_MODEL_PUBLISHING_DISABLED_TAG } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { BindableModel } from "~/api/domain/BindableModel.js";

describe("BindableModel", () => {
    it("is not bindable for a private model", () => {
        const model = BindableModel.from({ isPrivate: true, tags: [] });
        expect(model.isBindable()).toBe(false);
        expect(model.problem()).toBe("private");
    });

    it("is not bindable for a model tagged as unpublishable", () => {
        const tagged = BindableModel.from({
            isPrivate: false,
            tags: [CMS_MODEL_PUBLISHING_DISABLED_TAG]
        });
        expect(tagged.isBindable()).toBe(false);
        expect(tagged.problem()).toBe("unpublishable");
        const literal = BindableModel.from({ isPrivate: false, tags: ["$publishing:false"] });
        expect(literal.isBindable()).toBe(false);
    });

    it("is not bindable for a singleton model, with or without publishing", () => {
        const singleton = BindableModel.from({ isPrivate: false, tags: ["singleEntry"] });
        expect(singleton.isBindable()).toBe(false);
        expect(singleton.problem()).toBe("singleton");
        const publishing = BindableModel.from({
            isPrivate: false,
            tags: ["singleEntry", "$publishing:true"]
        });
        expect(publishing.isBindable()).toBe(false);
    });

    it("is bindable for a public model, with or without other tags", () => {
        expect(BindableModel.from({ isPrivate: false, tags: [] }).isBindable()).toBe(true);
        expect(BindableModel.from({ isPrivate: false, tags: ["type:model"] }).isBindable()).toBe(
            true
        );
        const bare = BindableModel.from({ isPrivate: undefined, tags: undefined });
        expect(bare.isBindable()).toBe(true);
        expect(bare.problem()).toBeNull();
    });
});
