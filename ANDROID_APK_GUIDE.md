# Compilar APK para Samsung One UI 9.0

Este proyecto incluye el proyecto nativo de Android (`/android`) listo para generar la APK con tu mismo código web local y el puente nativo `SamsungWallpaperBridge` (`WallpaperManager`).

## Opción 1: Instalar directamente en tu Samsung ahora mismo (PWA)
Abre la aplicación en **Samsung Internet** o **Chrome** en tu teléfono y toca **Instalar app** (o menú -> *Añadir a pantalla de inicio*). Funciona sin conexión y procesa todas las fotos localmente.

## Opción 2: Generar el archivo `.apk` con Android Studio
1. Ejecuta en la raíz del proyecto:
   ```bash
   npm install
   npm run android:sync
   ```
2. Abre la carpeta `android/` en **Android Studio**.
3. En el menú superior selecciona **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Copia `android/app/build/outputs/apk/debug/app-debug.apk` a tu Samsung e instálalo.

## Opción 3: Compilar la `.apk` en la nube gratis con GitHub Actions (sin instalar Android Studio)
1. Sube este proyecto a un repositorio de GitHub.
2. Ve a la pestaña **Actions** y ejecuta **Build Samsung One UI Android APK**.
3. Al finalizar, descarga el artefacto **OneUI-Escena-Espacial-APK** (`app-debug.apk`).
