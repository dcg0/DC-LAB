#!/bin/sh
set -eu

# Ejecutar desde la raíz del repositorio. La salida se publica desde main:/.
cd "$(dirname "$0")/.."
# Pages solo usa el simulador local; no necesita credenciales ni configuración externa.
MANUS_PROJECT_ID= MANUS_OAUTH_PORTAL_URL= MANUS_API_URL= MANUS_API_BROWSER_KEY= pnpm run build:pages

# Este directorio está reservado exclusivamente a archivos generados por Vite.
rm -rf dclab-assets
cp -R dist/public/dclab-assets dclab-assets
mkdir -p api/platform
cp dist/public/api/platform/config.js api/platform/config.js
cp dist/public/index.html dist/public/dclab-cover.png dist/public/dclab-icon.png .
: > .nojekyll

printf '%s\n' 'Archivos de GitHub Pages regenerados en la raíz del repositorio.'
