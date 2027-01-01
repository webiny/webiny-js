import { describeTenantMoveContract } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/describeTenantMoveContract.js";
import { startMoveBackend } from "./startMoveBackend.js";

describeTenantMoveContract("DynamoDB + OpenSearch to Postgres", startMoveBackend);
