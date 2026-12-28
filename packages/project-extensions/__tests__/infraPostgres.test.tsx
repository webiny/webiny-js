import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { AuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { Pglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Postgres as StandalonePostgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Sqlite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { PlanetScale } from "@webiny/planetscale";
import { Supabase } from "@webiny/supabase";
import { Infra } from "~/namespaces/infra.js";

/* Calls the namespace member as a function, the way React would render it. */
const render = (Component: React.ComponentType<any>, props: Record<string, unknown>) => {
    return (Component as unknown as (props: Record<string, unknown>) => React.ReactElement)(props);
};

const standaloneProps = {
    host: "localhost",
    port: 5432,
    user: "webiny",
    password: "webiny",
    database: "webiny"
};

/*
 * Type-level: each component takes only its own props. `tsc` checks this file, so a prop that
 * leaked from one to the other would fail the build.
 */
export const typeChecks = [
    <Infra.Core.Postgres
        key="standalone"
        {...standaloneProps}
        ssl={{ rejectUnauthorized: false }}
    />,
    <Infra.Core.AuroraPostgres key="aws-defaults" />,
    <Infra.Core.AuroraPostgres key="aws" minCapacity={0.5} maxCapacity={8} readers={1} rdsProxy />,
    // @ts-expect-error `Infra.Core.Postgres` is standalone only: it has no Aurora capacity.
    <Infra.Core.Postgres key="standalone-capacity" {...standaloneProps} minCapacity={1} />,
    // @ts-expect-error `Infra.Core.Postgres` needs the connection props.
    <Infra.Core.Postgres key="standalone-incomplete" />,
    // @ts-expect-error The standalone props stay complete: `port` must be a number.
    <Infra.Core.Postgres key="wrong-port" {...standaloneProps} port="5432" />,
    // @ts-expect-error `Infra.Core.AuroraPostgres` connects to the cluster it creates: no `host`.
    <Infra.Core.AuroraPostgres key="aws-host" host="localhost" />,
    // @ts-expect-error `poolSize` is internal.
    <Infra.Core.AuroraPostgres key="aws-pool" poolSize={4} />,
    // @ts-expect-error `readers` is a number.
    <Infra.Core.AuroraPostgres key="wrong-readers" readers="two" />,
    // @ts-expect-error The databases are under `Infra.Core` only.
    <Infra.AuroraPostgres key="top-level-aurora" />,
    // @ts-expect-error The databases are under `Infra.Core` only.
    <Infra.PlanetScale key="top-level-planetscale" />,
    // @ts-expect-error The databases are under `Infra.Core` only.
    <Infra.Supabase key="top-level-supabase" />,
    // @ts-expect-error The databases are under `Infra.Core` only.
    <Infra.Postgres key="top-level-postgres" {...standaloneProps} />,
    // @ts-expect-error The databases are under `Infra.Core` only.
    <Infra.Pglite key="top-level-pglite" />,
    // @ts-expect-error The databases are under `Infra.Core` only.
    <Infra.Sqlite key="top-level-sqlite" filename="./.webiny/server.sqlite" />
];

describe("Infra.Core.Postgres and Infra.Core.AuroraPostgres", () => {
    const originalHostingType = process.env.WEBINY_HOSTING_TYPE;

    afterEach(() => {
        if (originalHostingType === undefined) {
            delete process.env.WEBINY_HOSTING_TYPE;
        } else {
            process.env.WEBINY_HOSTING_TYPE = originalHostingType;
        }
    });

    it("Infra.Core.Postgres is the standalone component", () => {
        expect(Infra.Core.Postgres).toBe(StandalonePostgres);
    });

    it("Infra.Core.AuroraPostgres is the AWS component", () => {
        expect(Infra.Core.AuroraPostgres).toBe(AuroraPostgres);
    });

    // They are new in 6.6.0, so no project can have the top-level names.
    it("has every SQL database under Infra.Core only", () => {
        expect(Infra.Core.Pglite).toBe(Pglite);
        expect(Infra.Core.Sqlite).toBe(Sqlite);
        expect(Infra.Core.PlanetScale).toBe(PlanetScale);
        expect(Infra.Core.Supabase).toBe(Supabase);
        expect(Infra).not.toHaveProperty("AuroraPostgres");
        expect(Infra).not.toHaveProperty("PlanetScale");
        expect(Infra).not.toHaveProperty("Supabase");
        expect(Infra).not.toHaveProperty("Postgres");
        expect(Infra).not.toHaveProperty("Pglite");
        expect(Infra).not.toHaveProperty("Sqlite");
    });

    it("refuses Infra.Core.Postgres in an AWS project", () => {
        process.env.WEBINY_HOSTING_TYPE = "aws";

        expect(() => render(Infra.Core.Postgres, standaloneProps)).toThrow(
            `"Infra/Postgres" is only available in standalone projects. This project's hosting type is "aws".`
        );
    });

    it("refuses Infra.Core.AuroraPostgres in a standalone project", () => {
        process.env.WEBINY_HOSTING_TYPE = "standalone";

        expect(() => render(Infra.Core.AuroraPostgres, {})).toThrow(
            `"Infra/AuroraPostgres" is only available in AWS projects. This project's hosting type is "standalone".`
        );
    });

    it("has no RdsProxy: the proxy is the rdsProxy prop of Infra.Core.AuroraPostgres", () => {
        expect(Infra).not.toHaveProperty("RdsProxy");
        expect(Infra.Core).not.toHaveProperty("RdsProxy");
    });
});
