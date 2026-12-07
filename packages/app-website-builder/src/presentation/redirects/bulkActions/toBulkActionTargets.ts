import type { BulkActionTarget } from "@webiny/app-admin/components/BulkActions/toBulkActionResults.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";

/** A redirect's row in the results dialog shows the path it redirects from. */
export function toBulkActionTargets(redirects: Redirect[]): BulkActionTarget[] {
    return redirects.map(redirect => ({ id: redirect.id, title: redirect.redirectFrom }));
}
