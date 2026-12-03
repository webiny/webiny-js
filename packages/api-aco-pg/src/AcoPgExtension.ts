import { createFeature } from "@webiny/feature/api";
import { isPostgresScope } from "@webiny/api-core-sql";
import { AcoPgFeature } from "./AcoPgFeature.js";

/**
 * The API extension `<AcoPg />` adds to the project: folder-level permissions from the folder
 * catalog, on the Postgres CMS storage. Its own module, so the API bundle imports only the storage,
 * not the project extension.
 *
 * Like `<HeadlessCmsPg />`, it registers only in a scope whose connection is Postgres: a scope on
 * another storage of the deploy keeps that storage's own folder-level permissions.
 */
export const AcoPgExtension = createFeature({
    name: "AcoPgExtension",
    register(container) {
        if (!isPostgresScope(container)) {
            return;
        }
        AcoPgFeature.register(container);
    }
});
