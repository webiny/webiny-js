import { describeMovedWorkContract } from "./contract/describeMovedWorkContract.js";
import { startMovedWorkBackend } from "./startMovedWorkBackend.js";

describeMovedWorkContract("DynamoDB to Postgres", () => startMovedWorkBackend("dynamodb"));
describeMovedWorkContract("Postgres to Postgres", () => startMovedWorkBackend("postgres"));
