import { Route } from "@webiny/app-admin";
import { UploadPagePath } from "~/shared/UploadPagePath.js";

export const Routes = {
    // Where an agent's `requestFileUpload` link sends the person.
    Upload: new Route({
        name: "Mcp/Upload",
        path: UploadPagePath.ROUTE_PATTERN,
        params: zod => ({
            id: zod.string()
        })
    })
};
