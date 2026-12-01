#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dbDir = path.join(root, "db");
const dbFile = path.join(dbDir, "custom.db");

mkdirSync(dbDir, { recursive: true });

// Относительные file:-пути резолвим от prisma/ (семантика .env.example:
// путь пишется относительно prisma/schema.prisma) и делаем абсолютными —
// так команда получает один и тот же путь независимо от каталога запуска.
function toAbsoluteDbUrl(url) {
  const match = /^file:(.+)$/.exec(url);
  if (!match) return url; // не SQLite (например, postgresql://) — не трогаем
  const file = match[1];
  if (path.isAbsolute(file) || /^[a-zA-Z]:[\\/]/.test(file) || file.startsWith("~")) return url;
  return `file:${path.resolve(root, "prisma", file)}`;
}

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = `file:${dbFile}`;
} else {
  process.env.DATABASE_URL = toAbsoluteDbUrl(process.env.DATABASE_URL);
}

const [cmd, ...args] = process.argv.slice(2);
if (!cmd) {
  console.error("[ensure-db-env] no command provided");
  process.exit(1);
}

// Локальные бинарники запускаем напрямую через node — это обходит ограничение
// Windows (CVE-2024-27980), при котором spawnSync с shell:false не может
// запускать .cmd-обёртки (npx.cmd, npm.cmd) без shell:true.
const localBins = {
  prisma: path.join("node_modules", "prisma", "build", "index.js"),
  tsx: path.join("node_modules", "tsx", "dist", "cli.mjs"),
  next: path.join("node_modules", "next", "dist", "bin", "next"),
};

let exec = process.execPath;
let execArgs;
const rel = localBins[cmd];
if (rel) {
  const cli = path.join(root, rel);
  if (!existsSync(cli)) {
    console.error(`[ensure-db-env] не найден локальный бинарник: ${cli}`);
    process.exit(1);
  }
  execArgs = [cli, ...args];
} else {
  exec = cmd;
  execArgs = args;
}

const child = spawnSync(exec, execArgs, {
  cwd: root,
  stdio: "inherit",
  shell: false,
  env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL },
});

if (child.error) {
  console.error("[ensure-db-env] spawnSync ошибка:", child.error.message);
  process.exit(1);
}

process.exit(child.status ?? 1);
