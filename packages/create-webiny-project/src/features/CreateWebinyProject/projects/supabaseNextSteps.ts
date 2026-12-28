/** The file a Supabase project's one-time database setup runs, inside the created project. */
export const SUPABASE_ROLES_SQL = "node_modules/@webiny/supabase/infra/supabase-roles.sql";

/**
 * The variables the created `webiny.config.tsx` reads `<Infra.Core.Supabase />`'s settings from.
 */
export const SUPABASE_ENV_VARS = [
    ["SUPABASE_POOLER_HOST", "the pooler host, from the Dashboard's Connect dialog"],
    ["SUPABASE_PROJECT_REF", "the project's reference (the <ref> in <ref>.supabase.co)"],
    ["SUPABASE_APP_PASSWORD", "the app role's password from the SQL above"],
    ["SUPABASE_MIGRATOR_PASSWORD", "the migrator role's password from the SQL above"]
] as const;

/** The project's hosting type: the steps differ only in where the project runs and how it starts. */
export type SupabaseNextStepsHosting = "aws" | "standalone";

/**
 * What a project created with "Postgres (Supabase)" needs before it first runs, printed instead of
 * the offer to deploy it (AWS) or alongside the command that starts it (standalone): neither can
 * succeed until the database is set up and the config's variables are set. One
 * `<Infra.Core.Supabase />` with the same settings in both hostings, so the same steps.
 */
export const supabaseNextSteps = (
    projectName: string,
    hosting: SupabaseNextStepsHosting
): string[] => {
    const aws = hosting === "aws";
    return [
        aws
            ? "Before the first deploy, set up your Supabase database:"
            : "Before you start the project, set up your Supabase database:",
        "",
        aws
            ? "  1. Create a project at https://supabase.com/dashboard, best in the AWS region you chose."
            : "  1. Create a project at https://supabase.com/dashboard, best in a region near you.",
        `  2. Open ${SUPABASE_ROLES_SQL}, fill in two new passwords for the`,
        "     app role and the migrator role, and run it once in the Dashboard's SQL editor.",
        `     It creates the \`webiny\` schema and the two roles ${aws ? "the deploy logs" : "the server logs"} in as.`,
        `  3. Set these variables, for example in ${projectName}/.env (git ignores it):`,
        ...SUPABASE_ENV_VARS.map(([name, what]) => `       ${name}: ${what}`),
        ...(aws
            ? [
                  "     Don't rename them to WEBINY_*: the deploy copies every WEBINY_* variable into the",
                  "     API functions' env.",
                  `  4. Deploy: cd ${projectName} && yarn webiny deploy`
              ]
            : [
                  "     The server runs the schema setup when it starts, as the migrator role.",
                  `  4. Start it: cd ${projectName} && yarn dev`
              ])
    ];
};
