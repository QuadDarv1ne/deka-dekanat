import { PrismaClient, Prisma } from '@prisma/client'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Единственный экземпляр PrismaClient на процесс.
 *
 * Самодостаточное вычисление DATABASE_URL: в среде деплоя может не быть ни
 * .env (он gitignored), ни переменных окружения (если сервер запустили напрямую,
 * node .next/standalone/server.js — Next 16 не запекает env в standalone-конфиг).
 * Тогда поднимаемся от текущего каталога вверх, пока не найдём корень проекта
 * (prisma/schema.prisma), и берём db/custom.db оттуда. В standalone-режиме cwd
 * — это .next/standalone, поэтому подъём вверх обязателен.
 *
 * Относительные file:-пути (как в .env: file:../db/custom.db) делаем абсолютными.
 * Semantics — как у Prisma CLI: путь считается относительно prisma/, иначе
 * рантайм резолвит его от рабочего каталога процесса и база «не находится».
 */
function findProjectRoot(): string | null {
  let dir = process.cwd()
  for (let i = 0; i < 12; i++) {
    if (fs.existsSync(path.join(dir, 'prisma', 'schema.prisma'))) return dir
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return null
}

function toAbsoluteDbUrl(url: string): string {
  const match = /^file:(.+)$/.exec(url)
  if (!match) return url // не SQLite (например, postgresql://) — не трогаем
  const file = match[1]
  const isAbsolute =
    path.isAbsolute(file) || /^[a-zA-Z]:[\\/]/.test(file) || file.startsWith('~')
  if (isAbsolute) return url
  const anchor = findProjectRoot() ?? process.cwd()
  return `file:${path.resolve(path.join(anchor, 'prisma'), file)}`
}

function resolveDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return toAbsoluteDbUrl(process.env.DATABASE_URL)

  const root = findProjectRoot()
  if (root) return `file:${path.join(root, 'db', 'custom.db')}`
  return `file:${path.join(process.cwd(), 'db', 'custom.db')}`
}

process.env.DATABASE_URL = resolveDatabaseUrl()

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

/**
 * Логирование SQL. По умолчанию пишем только ошибки: подробный лог каждого
 * запроса полезен при отладке, но в продакшене это лишний шум в stdout и
 * заметная нагрузка на горячих маршрутах. Включается PRISMA_LOG_QUERIES=1.
 */
const prismaLog: Prisma.LogLevel[] =
  process.env.PRISMA_LOG_QUERIES === '1' ? ['query', 'info', 'warn', 'error'] : ['error']

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: prismaLog,
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
