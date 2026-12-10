import type { MenuIdentity } from "~/admin/domain/MenuDetails.js";

export interface MenuRevisionItem {
    id: string;
    version: number;
    status: string;
    savedOn: string;
    savedBy: MenuIdentity | null;
    bySync: boolean;
}
