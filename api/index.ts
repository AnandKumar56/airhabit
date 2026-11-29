/**
 * @fileoverview Vercel Serverless entrypoint exporting the hardened Express API application.
 */

import { createApiApp } from "../server/createApp.js";

const app = createApiApp();

export default app;
