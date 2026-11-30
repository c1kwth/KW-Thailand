import { loadEnvFile } from "node:process";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";

loadEnvFile(".env.it-test");
const url = new URL(process.env.DATABASE_URL ?? "");
if (url.hostname !== "127.0.0.1" || url.port !== "3308" || url.pathname !== "/office_it_test" || process.env.NODE_ENV === "production") throw new Error("The QA application requires the isolated IT database.");
const production = process.argv.includes("--production");
const args = production ? [".next/standalone/server.js"] : ["node_modules/next/dist/bin/next", "dev", "--port", "3138"];
const child = spawn(process.execPath, args, { stdio: "inherit", env: { ...process.env, NODE_ENV: production ? "production" : "development", PORT: "3138", HOSTNAME: "localhost", AUTH_SECRET: randomBytes(48).toString("base64url"), AUTH_TRUST_HOST: "true", AUTH_URL: "http://localhost:3138", AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "" } });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
