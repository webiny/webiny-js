import type { WbIdentity } from "~/types.js";
import type { WbLive } from "~/types.js";
import type { WbLocation } from "~/types.js";
import type { WbPageSystem } from "~/types.js";
import type { WbStatus } from "~/constants.js";
import type { Page } from "~/domain/Page/index.js";

export interface PageDto {
    id: string;
    entryId: string;
    status: WbStatus;
    version: number;
    location: WbLocation;
    properties: Record<string, any>;
    metadata: Record<string, any>;
    bindings: Record<string, any>;
    elements: Record<string, any>;
    extensions: Record<string, any>;
    createdBy: WbIdentity;
    createdOn: string;
    savedBy: WbIdentity;
    savedOn: string;
    modifiedBy: WbIdentity;
    modifiedOn: string;
    system: WbPageSystem | null;
    live: WbLive | null;
}

export class PageDtoMapper {
    static toDTO(page: Page): PageDto {
        return {
            id: page.id,
            entryId: page.entryId,
            status: page.status,
            version: page.version,
            location: page.location,
            properties: page.properties,
            metadata: page.metadata,
            bindings: page.bindings,
            elements: page.elements,
            extensions: page.extensions,
            createdBy: page.createdBy,
            createdOn: page.createdOn,
            savedBy: page.savedBy,
            savedOn: page.savedOn,
            modifiedBy: page.modifiedBy,
            modifiedOn: page.modifiedOn,
            live: page.live,
            system: page.system
        };
    }
}
