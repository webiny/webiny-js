import { describe, expect, it } from "vitest";
import { DefaultWatchLocalFilesService } from "~/services/WatchLocalFilesService/WatchLocalFilesService.js";

/**
 * `webiny watch`: a forwarded function runs on this machine with the deployed function's env. Paths
 * in it that point into the deployed code (`/var/task/...`) are replaced with the local files the
 * watch hooks name.
 */
describe("the local env of a watched function", () => {
    const LAMBDA_CA = "/var/task/ca.pem";
    const LOCAL_CA = "/Users/dev/project/node_modules/some-db/infra/ca.pem";

    it("is the deployed env unchanged when no hook named a local file", () => {
        const service = new DefaultWatchLocalFilesService();
        const env = { WEBINY_PG_SSL_CA: LAMBDA_CA, AWS_REGION: "eu-west-1" };

        expect(service.toLocalEnv(env)).toEqual(env);
    });

    it("points a setting at the local file that stands for the deployed one", () => {
        const service = new DefaultWatchLocalFilesService();
        service.set(LAMBDA_CA, LOCAL_CA);

        expect(
            service.toLocalEnv({
                WEBINY_PG_SSL_CA: LAMBDA_CA,
                AWS_REGION: "eu-west-1",
                OTHER_FILE: "/var/task/other.pem"
            })
        ).toEqual({
            WEBINY_PG_SSL_CA: LOCAL_CA,
            AWS_REGION: "eu-west-1",
            // A file no hook named stays as deployed.
            OTHER_FILE: "/var/task/other.pem"
        });
    });

    it("replaces the path inside a JSON setting too, keeping it valid JSON", () => {
        const service = new DefaultWatchLocalFilesService();
        const windowsCa = "C:\\project\\node_modules\\some-db\\infra\\ca.pem";
        service.set(LAMBDA_CA, windowsCa);

        const storages = JSON.stringify([
            { id: "s1", connection: { WEBINY_PG_SSL_CA: LAMBDA_CA, WEBINY_PG_HOST: "db" } }
        ]);
        const localEnv = service.toLocalEnv({ WEBINY_TENANT_STORAGES: storages });

        expect(JSON.parse(localEnv.WEBINY_TENANT_STORAGES)).toEqual([
            { id: "s1", connection: { WEBINY_PG_SSL_CA: windowsCa, WEBINY_PG_HOST: "db" } }
        ]);
    });

    it("refuses a path outside the deployed code", () => {
        const service = new DefaultWatchLocalFilesService();

        expect(() => service.set("/etc/ssl/ca.pem", LOCAL_CA)).toThrow(
            /must start with \/var\/task\//
        );
    });
});
