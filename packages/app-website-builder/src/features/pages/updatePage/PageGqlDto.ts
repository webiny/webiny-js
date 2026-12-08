import type { PageLayout } from "@webiny/website-builder-sdk";
import type { WbStatus } from "~/constants.js";
import type { WbIdentity } from "~/types.js";
import type { WbLocation } from "~/types.js";

export interface PageGqlDto {
    id: string;
    entryId: string;
    status: WbStatus;
    location: WbLocation;
    properties: Record<string, any>;
    metadata: Record<string, any>;
    bindings: Record<string, any>;
    elements: Record<string, any>;
    extensions: Record<string, any>;
    layout?: PageLayout | null;
    createdBy: WbIdentity;
    createdOn: string;
    savedBy: WbIdentity;
    savedOn: string;
    modifiedBy: WbIdentity | null;
    modifiedOn: string | null;
    revisionDescription: string | undefined;
}
