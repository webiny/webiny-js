/**
 * Agent adapter: Claude Code
 *
 * MCP config : .mcp.json  (project-level, checked into git)
 * Hint file  : CLAUDE.md  (Claude Code reads this automatically each session)
 *
 * Docs: https://docs.anthropic.com/en/docs/claude-code/mcp
 */

import { join } from "path";
import type { IUi } from "../ui.js";
import type { AgentPreset } from "./types.js";
import { writeMcpConfig } from "./shared.js";
import { writeHintFile } from "./shared.js";
import { webinyHintBlock } from "./shared.js";
import { printDone } from "./shared.js";

export const preset: AgentPreset = {
    slug: "claude",
    displayName: "Claude Code",
    configFile: ".mcp.json",
    hintFile: "CLAUDE.md"
};

interface InitParams {
    ui: IUi;
    cwd: string;
}

export async function init({ ui, cwd }: InitParams): Promise<void> {
    ui.info("Setting up for Claude Code...");

    writeMcpConfig({
        ui,
        configPath: join(cwd, ".mcp.json")
    });

    writeHintFile({
        ui,
        hintPath: join(cwd, "CLAUDE.md"),
        content: webinyHintBlock({ heading: "## Webiny" })
    });

    printDone({ ui });
}
