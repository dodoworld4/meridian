const { spawnSync } = require("node:child_process");
const path = require("node:path");

// Production and preview can share a database connection. Only a successful
// production build is allowed to migrate before Vercel marks it ready.
if (process.env.VERCEL_ENV === "production") {
  const prisma = path.resolve(__dirname, "../node_modules/prisma/build/index.js");
  const result = spawnSync(process.execPath, [prisma, "migrate", "deploy"], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
