import type { PageLayout } from "@webiny/website-builder-sdk";
import type { WbIdentity } from "~/types.js";
import type { WbLocation } from "~/types.js";
import type { WbStatus } from "~/constants.js";

export interface PageGatewayDto {
    id: string;
    entryId: string;
    status: WbStatus;
    version: number;
    locked: boolean;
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
