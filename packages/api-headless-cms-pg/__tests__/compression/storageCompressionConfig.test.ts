import { describe, expect, it } from "vitest";
import { Container } from "@webiny/feature/api";
import { StorageCompressionConfig } from "@webiny/api-headless-cms/exports/api/cms/storage.js";
import { HeadlessCmsPgFeature } from "~/HeadlessCmsPgFeature.js";

describe("Postgres CMS storage and field value compression", () => {
    it("turns compression of field values off", () => {
        const container = new Container();

        HeadlessCmsPgFeature.register(container);

        expect(container.resolve(StorageCompressionConfig)).toEqual({ compress: false });
    });
});
