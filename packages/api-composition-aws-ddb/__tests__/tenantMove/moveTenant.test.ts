import { describeTenantMoveContract } from "./contract/describeTenantMoveContract.js";
import { startMoveBackend } from "./startMoveBackend.js";

describeTenantMoveContract("DynamoDB to Postgres", () => startMoveBackend());
