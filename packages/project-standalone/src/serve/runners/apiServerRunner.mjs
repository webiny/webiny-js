import fs from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

// Copied verbatim into `<workspace>/apps/api/.serve.mjs` by project-server, then run (under Node's
// `--watch` for dev, or once for `serve`). PORT is injected via env.
const port = Number(process.env.PORT || 3002);

// Deploy/WCP builds rename the app handler to `_handler.mjs` and put a telemetry wrapper at
// `handler.mjs`; dev/watch builds have no telemetry and emit a plain `handler.mjs`. Prefer the
// un-wrapped server handler when present, else the plain one.
const wrapped = new URL("./graphql/build/_handler.mjs", import.meta.url);
const plain = new URL("./graphql/build/handler.mjs", import.meta.url);
const resolveTarget = () =>
  fs.existsSync(wrapped) ? wrapped : fs.existsSync(plain) ? plain : null;

// On the very first watch run the build may not have landed yet. Wait for it instead of throwing
// ERR_MODULE_NOT_FOUND, which `--watch` would surface as a scary crash + stack trace before retrying.
let target = resolveTarget();
if (!target) {
  console.log("waiting for first build…");
  while (!target) {
    await sleep(200);
    target = resolveTarget();
  }
}

/*
 * Printed when the server can't start, after the error, both on stderr so they arrive in this order.
 * `webiny watch` reads this exact line to tell that the api is down: under Node's `--watch` the
 * process keeps running after a failed start, so nothing else shows it. Change it together with
 * `SERVER_FAILED` in @webiny/cli-standalone.
 */
const FAILED_LINE = "server failed to start";

const fail = error => {
  console.error(error);
  console.error(FAILED_LINE);
  process.exit(1);
};

// The handler is created asynchronously (the server builds its root container + attaches the
// WebSockets upgrade handler at startup), so await it before listening.
let server;
try {
  const { handler } = await import(target.href);
  server = await handler;
} catch (error) {
  fail(error);
}

// A port that is already taken arrives here, not as a throw from `listen`.
server.on("error", fail);
server.listen(port, () => {
  console.log("listening on http://localhost:" + port);
});
