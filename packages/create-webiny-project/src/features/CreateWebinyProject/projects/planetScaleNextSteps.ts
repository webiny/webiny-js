/** The file a PlanetScale project's one-time database setup runs, inside the created project. */
export const PLANETSCALE_ROLES_SQL = "node_modules/@webiny/planetscale/infra/planetscale-roles.sql";

/**
 * The variables the created `webiny.config.tsx` reads `<Infra.Core.PlanetScale />`'s settings from.
 */
export const PLANETSCALE_ENV_VARS = [
    ["PLANETSCALE_HOST", "the branch's host, from the database's Connect page"],
    ["PLANETSCALE_BRANCH_ID", "the branch's id (the <branch id> in the postgres.<branch id> user)"],
    ["PLANETSCALE_APP_PASSWORD", "the app role's password from the SQL above"],
    ["PLANETSCALE_MIGRATOR_PASSWORD", "the migrator role's password from the SQL above"]
] as const;

/**
 * The cap on the database connections the branch's PgBouncer opens, which Webiny can't set itself:
 * PgBouncer's settings aren't reachable over SQL. 15 suits the smallest database (PS-5); the rule
 * for others is in `@webiny/planetscale`'s DEVELOPMENT.md. The project's creation asks nothing about
 * it: the steps set the default.
 */
export const PLANETSCALE_MAX_DB_CONNECTIONS_COMMAND =
    "pscale branch resize <database> <branch> --parameters pgbouncer.max_db_connections=15";

/** The project's hosting type: the steps differ only in where the project runs and how it starts. */
export type PlanetScaleNextStepsHosting = "aws" | "standalone";

/**
 * What a project created with "Postgres (PlanetScale)" needs before it first runs, printed instead
 * of the offer to deploy it (AWS) or alongside the command that starts it (standalone): neither can
 * succeed until the database is set up and the config's variables are set. One
 * `<Infra.Core.PlanetScale />` with the same settings in both hostings, so the same steps.
 */
export const planetScaleNextSteps = (
    projectName: string,
    hosting: PlanetScaleNextStepsHosting
): string[] => {
    const aws = hosting === "aws";
    return [
        aws
            ? "Before the first deploy, set up your PlanetScale database:"
            : "Before you start the project, set up your PlanetScale database:",
        "",
        aws
            ? "  1. Create a Postgres 18 database at https://app.planetscale.com, best in the AWS region you chose."
            : "  1. Create a Postgres 18 database at https://app.planetscale.com, best in a region near you.",
        "     On its Connect page, create the default `postgres` role and keep its password.",
        `  2. Open ${PLANETSCALE_ROLES_SQL}, fill in two new passwords for the`,
        "     app role and the migrator role, and run it once as `postgres` on port 5432, e.g. with",
        "     psql and the Connect page's connection string.",
        `     It creates the \`webiny\` schema and the two roles ${aws ? "the deploy logs" : "the server logs"} in as.`,
        "  3. Cap the database connections the branch's PgBouncer opens, so a burst of requests",
        "     can't lock the schema setup out: on the dashboard (Clusters > Parameters, PgBouncer's",
        "     max_db_connections = 15, then Queue and Apply) or with the PlanetScale CLI:",
        `       ${PLANETSCALE_MAX_DB_CONNECTIONS_COMMAND}`,
        `  4. Set these variables, for example in ${projectName}/.env (git ignores it):`,
        ...PLANETSCALE_ENV_VARS.map(([name, what]) => `       ${name}: ${what}`),
        ...(aws
            ? [
                  "     Don't rename them to WEBINY_*: the deploy copies every WEBINY_* variable into the",
                  "     API functions' env.",
                  `  5. Deploy: cd ${projectName} && yarn webiny deploy`
              ]
            : [
                  "     The server runs the schema setup when it starts, as the migrator role.",
                  `  5. Start it: cd ${projectName} && yarn dev`
              ])
    ];
};
