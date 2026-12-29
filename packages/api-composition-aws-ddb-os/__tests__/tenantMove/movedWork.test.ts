import { describeMovedWorkContract } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/describeMovedWorkContract.js";
import { startMovedWorkBackend } from "./startMovedWorkBackend.js";

describeMovedWorkContract("DynamoDB + OpenSearch to Postgres", startMovedWorkBackend);
