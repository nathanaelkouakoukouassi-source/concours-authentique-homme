#!/usr/bin/env node
/**
 * Produit une archive ZIP autonome par application Kliché.
 *
 *   pnpm package:apps              → toutes les archives disponibles
 *   pnpm package:apps studio       → une seule
 *
 * Chaque archive ne contient que les fichiers suivis par git (jamais de .env,
 * de node_modules ni de fichiers générés), un package.json racine adapté, un
 * lockfile réduit à ses dépendances et un README d'installation.
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { zipSync } from 'fflate'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'var', 'archives')
const rootPackage = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const COMMON_FILES = ['tsconfig.base.json', '.npmrc', '.gitignore', 'pnpm-workspace.yaml', 'pnpm-lock.yaml']

const SERVER_PACKAGES = ['config', 'contracts', 'database', 'permissions', 'auth', 'email', 'jobs'].map((name) => `packages/${name}`)

const TARGETS = {
  studio: {
    title: 'Kliché Studio — application des photographes',
    include: ['apps/studio', 'packages/contracts', 'packages/permissions', 'packages/ui'],
    scripts: {
      dev: 'pnpm --filter @kliche/studio dev',
      build: 'pnpm --filter @kliche/studio build',
      start: 'pnpm --filter @kliche/studio start',
      typecheck: 'pnpm -r typecheck',
      test: 'pnpm -r --workspace-concurrency=1 test',
    },
    readme: `Interface web des photographes : inscription, connexion, onboarding, tableau de bord, paramètres.

Cette application ne contient aucune donnée : elle s'appuie sur **l'API Kliché** (archive \`kliche-serveur\`),
qui doit être démarrée et joignable.

## Installation

\`\`\`bash
pnpm install
cp apps/studio/.env.example apps/studio/.env.local   # renseigner API_INTERNAL_URL
pnpm dev                                             # http://localhost:3001
\`\`\`

## Production

\`\`\`bash
API_INTERNAL_URL=https://adresse-privee-de-l-api pnpm build
pnpm start
\`\`\`

Sur Vercel : importer ce dossier, répertoire racine \`apps/studio\`, variable \`API_INTERNAL_URL\` définie pour le build et l'exécution.
L'adresse publique de Studio doit figurer dans \`APP_STUDIO_URL\` côté serveur (origines autorisées et liens des emails).`,
  },
  serveur: {
    title: 'Kliché Serveur — API centrale et worker (communs aux trois applications)',
    include: ['services/api', 'services/worker', ...SERVER_PACKAGES, 'documentation', '.env.example'],
    scripts: {
      dev: 'pnpm --parallel --filter @kliche/api --filter @kliche/worker dev',
      build: 'pnpm -r build',
      'start:api': 'pnpm --filter @kliche/api start',
      'start:worker': 'pnpm --filter @kliche/worker start',
      typecheck: 'pnpm -r typecheck',
      test: 'pnpm -r --workspace-concurrency=1 test',
      'db:generate': 'pnpm --filter @kliche/database db:generate',
      'db:migrate': 'pnpm --filter @kliche/database db:migrate',
      openapi: 'pnpm --filter @kliche/api openapi',
    },
    readme: `API centrale (Fastify) et worker de tâches asynchrones (emails, nettoyage), partagés par Kliché Studio,
Kliché Client et Kliché Administration. Toutes les données sont dans PostgreSQL.

## Installation

Prérequis : Node.js ≥ 22.12, pnpm 10, PostgreSQL 16.

\`\`\`bash
pnpm install
cp .env.example .env          # générer SECRET_KEY : openssl rand -base64 48
pnpm db:migrate
pnpm dev                      # API http://localhost:4000 (documentation : /docs) + worker
\`\`\`

## Production

\`\`\`bash
pnpm build
pnpm db:migrate               # avec la DATABASE_URL de production
pnpm start:api                # processus 1 (healthcheck : /ready)
pnpm start:worker             # processus 2, toujours actif
\`\`\`

Documentation complète : dossier \`documentation/\`.`,
  },
  complet: {
    title: 'Kliché — projet complet (monorepo)',
    include: ['apps', 'services', 'packages', 'tests', 'documentation', 'scripts', '.env.example', 'README.md'],
    scripts: null,
    readme: null,
  },
}

const UNAVAILABLE = {
  client: 'Kliché Client (galeries des clients) sera développée en phase 3, après les modules Prestations, Galeries et Photos (phase 2).',
  admin: 'Kliché Administration (back-office) sera développée en phase 7.',
}

function trackedFiles() {
  return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean)
}

function stage(name, target, files) {
  const dir = mkdtempSync(path.join(os.tmpdir(), `kliche-${name}-`))
  const selected = files.filter((file) => COMMON_FILES.includes(file) || target.include.some((prefix) => file === prefix || file.startsWith(`${prefix}/`)))
  for (const file of selected) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
    cpSync(path.join(ROOT, file), path.join(dir, file))
  }
  if (target.scripts) {
    const { fflate: _packaging, ...devDependencies } = rootPackage.devDependencies
    const pkg = { ...rootPackage, name: `kliche-${name}`, description: target.title, scripts: target.scripts, devDependencies }
    writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n')
    writeFileSync(path.join(dir, 'README.md'), `# ${target.title}\n\n${target.readme}\n`)
    // Lockfile réduit aux paquets présents dans l'archive (versions inchangées).
    execFileSync('pnpm', ['install', '--lockfile-only', '--ignore-scripts', '--silent'], { cwd: dir, stdio: 'inherit' })
  } else {
    cpSync(path.join(ROOT, 'package.json'), path.join(dir, 'package.json'))
  }
  return dir
}

function zipDirectory(dir, prefix) {
  const entries = {}
  const walk = (current) => {
    for (const entry of readdirSync(current)) {
      const full = path.join(current, entry)
      if (statSync(full).isDirectory()) {
        if (entry === 'node_modules') continue
        walk(full)
      } else {
        entries[`${prefix}/${path.relative(dir, full).split(path.sep).join('/')}`] = readFileSync(full)
      }
    }
  }
  walk(dir)
  return { data: zipSync(entries, { level: 9 }), count: Object.keys(entries).length }
}

const requested = process.argv.slice(2)
const names = requested.length > 0 ? requested : Object.keys(TARGETS)
mkdirSync(OUT, { recursive: true })
const files = trackedFiles()
let failed = false

for (const name of names) {
  if (UNAVAILABLE[name]) {
    console.log(`✗ ${name} : pas encore développée. ${UNAVAILABLE[name]}`)
    continue
  }
  const target = TARGETS[name]
  if (!target) {
    console.error(`✗ ${name} : cible inconnue (${[...Object.keys(TARGETS), ...Object.keys(UNAVAILABLE)].join(', ')})`)
    failed = true
    continue
  }
  const dir = stage(name, target, files)
  const { data, count } = zipDirectory(dir, `kliche-${name}`)
  const output = path.join(OUT, `kliche-${name}.zip`)
  writeFileSync(output, data)
  rmSync(dir, { recursive: true, force: true })
  console.log(`✓ ${path.relative(ROOT, output)} — ${count} fichiers, ${(data.length / 1024).toFixed(0)} Ko`)
}

if (!existsSync(OUT) || failed) process.exit(1)
