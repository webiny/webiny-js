import { createAbstraction } from "@webiny/feature/api";
import type { IEntryEntity } from "~/definitions/types.js";

/* The entity of the scope's storage's main table. DynamoDB with OpenSearch has one of its own. */
export const CopiedEntryEntity = createAbstraction<IEntryEntity>("Cms/Ddb/CopiedEntryEntity");

export namespace CopiedEntryEntity {
    export type Interface = IEntryEntity;
}
