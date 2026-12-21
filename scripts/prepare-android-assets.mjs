import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const androidWwwDir = path.join(root, 'android', 'app', 'src', 'main', 'assets', 'www');

console.log('1/2 Compilando bundle web de One UI 9.0 Escena Espacial...');
execSync('npm run build', { stdio: 'inherit', cwd: root });

console.log('2/2 Copiando assets compilados a android/app/src/main/assets/www ...');
fs.rmSync(androidWwwDir, { recursive: true, force: true });
fs.mkdirSync(androidWwwDir, { recursive: true });
fs.cpSync(distDir, androidWwwDir, { recursive: true });

// Rewrite root-relative asset paths to relative paths inside WebViewAssetLoader /assets/www/
const indexPath = path.join(androidWwwDir, 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html
    .replaceAll('href="/', 'href="./')
    .replaceAll('src="/', 'src="./')
    .replace(/<script[^>]*id="vite-plugin-pwa:register-sw"[^>]*><\/script>/g, '');
  fs.writeFileSync(indexPath, html, 'utf8');
}

console.log('Assets Android sincronizados correctamente.');
