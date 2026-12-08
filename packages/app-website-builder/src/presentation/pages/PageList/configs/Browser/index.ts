import { PageAction } from "./PageAction.js";
import { type PageActionConfig } from "./PageAction.js";
import { Table } from "./Table/index.js";
import { type TableConfig } from "./Table/index.js";
import { FiltersToWhere } from "./FiltersToWhere.js";
import { type FiltersToWhereConverter } from "./FiltersToWhere.js";
import { Filter } from "./Filter.js";
import { type FilterConfig } from "./Filter.js";
import { FolderAction } from "./FolderAction.js";
import { type FolderActionConfig } from "./FolderAction.js";
import { BulkAction } from "./BulkAction.js";
import { type BulkActionConfig } from "./BulkAction.js";
import { SidebarFooter } from "./SidebarFooter.js";
import { type SidebarFooterConfig } from "./SidebarFooter.js";

export interface BrowserConfig {
    bulkActions: BulkActionConfig[];
    filters: FilterConfig[];
    filtersToWhere: FiltersToWhereConverter[];
    folderActions: FolderActionConfig[];
    pageActions: PageActionConfig[];
    table: TableConfig;
    sidebarFooter: SidebarFooterConfig[];
}

export const Browser = {
    BulkAction,
    Filter,
    FiltersToWhere,
    Folder: {
        Action: FolderAction
    },
    Page: {
        Action: PageAction
    },
    Table,
    Sidebar: {
        Footer: SidebarFooter
    }
};
