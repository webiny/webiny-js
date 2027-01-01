import { describeCatchUpContract } from "./contract/describeCatchUpContract.js";
import { startCopyBackend } from "./startCopyBackend.js";

describeCatchUpContract("DynamoDB to Postgres", startCopyBackend);
