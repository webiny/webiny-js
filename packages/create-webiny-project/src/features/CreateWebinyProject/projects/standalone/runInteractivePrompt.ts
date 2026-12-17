import inquirer from "inquirer";
import { discoverAgents } from "@webiny/mcp";
import { StorageOps } from "./types.js";

const STORAGE_OPTIONS: Record<StorageOps, { value: StorageOps; name: string }> = {
    sqlite: {
        value: "sqlite",
        name: "SQLite (single-file local database)"
    },
    pglite: {
        value: "pglite",
        name: "PGlite (Postgres in WebAssembly, runs with `webiny watch`, nothing to install)"
    },
    postgres: {
        value: "postgres",
        name: "PostgreSQL (connect to a Postgres server)"
    },
    supabase: {
        value: "supabase",
        name: "Postgres (Supabase), in a Supabase project of your own"
    },
    planetscale: {
        value: "planetscale",
        name: "Postgres (PlanetScale), in a PlanetScale database of your own"
    }
};

export const runInteractivePrompt = async () => {
    console.log(
        "In order to create your new standalone Webiny project, please answer the following questions."
    );
    console.log();

    const agents = await discoverAgents();
    const agentChoices = [
        ...Array.from(agents.values()).map(a => ({
            value: a.preset.slug,
            name: a.preset.displayName
        })),
        { value: "other", name: "Other / not listed" }
    ];

    return inquirer.prompt([
        {
            type: "select",
            name: "storageOps",
            default: "sqlite",
            message: `Please choose the database setup you wish to use with your project:`,
            choices: Object.values(STORAGE_OPTIONS)
        },
        {
            type: "select",
            name: "aiAgent",
            default: "claude",
            message: "Please choose the AI agent you will use with your project:",
            choices: agentChoices
        }
    ]);
};
