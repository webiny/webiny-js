import type { BulkActionTarget } from "@webiny/app-admin/components/BulkActions/toBulkActionResults.js";
import type { FmFile } from "~/features/shared/types.js";

/** A file's row in the results dialog shows its name. */
export function toBulkActionTargets(files: FmFile[]): BulkActionTarget[] {
    return files.map(file => ({ id: file.id, title: file.name }));
}
