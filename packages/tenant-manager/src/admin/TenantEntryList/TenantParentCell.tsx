import React from "react";
import { Text } from "@webiny/admin-ui";
import { ContentEntryListConfig } from "@webiny/app-headless-cms";
import type { TenantEntry } from "~/admin/types.js";

const { useTableRow, isFolderRow } = ContentEntryListConfig.Browser.Table.Column;

/**
 * The tenant that created this one. Root's list shows every tenant at every level, so the parent
 * tells a tenant root created from one a sub-tenant created. Entries created before parents were
 * recorded are root's.
 */
export const TenantParentCell = () => {
    const { row } = useTableRow<TenantEntry>();

    if (isFolderRow(row)) {
        return <>{"-"}</>;
    }

    return <Text as={"div"}>{row.data.values.parent || "root"}</Text>;
};
