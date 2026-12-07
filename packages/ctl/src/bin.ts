#!/usr/bin/env node
import { runWebinyCtl } from "./runWebinyCtl.js";

const argv = process.argv.slice(2);
process.exitCode = await runWebinyCtl({ argv });
