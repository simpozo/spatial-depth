<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/eda61e0c-132e-4129-97d0-221123a7a59e

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`


## Motor de fondo espacial Android (implementación inicial)

La APK ahora incluye `SpatialWallpaperService`, un servicio nativo de fondo animado. La interfaz procesa la imagen en dos capas (fondo reconstruido y primer plano transparente), las entrega a `SamsungWallpaperBridge` y abre el selector nativo de fondos animados. El servicio dibuja ambas capas y usa el sensor de rotación para desplazar cada plano en direcciones opuestas.

**Importante:** esta implementación debe compilarse e instalarse en un Samsung real para validar orientación del sensor, permisos, rendimiento y compatibilidad del selector de One UI. Android estándar normalmente aplica los live wallpapers a Inicio; la disponibilidad de Bloqueo depende del selector del fabricante. La ventana de la funda Smart View no está expuesta por una API pública estándar y no se considera soportada por esta versión.

## APK de prueba 1.0.1

Corrección para el fallo de pantalla negra y bloqueo al elegir un fondo. La aplicación transfiere las capas por fragmentos, valida los archivos, abre el selector nativo desde el hilo de interfaz y renderiza en otro proceso e hilo con frecuencia limitada. No registra un fondo como aplicado solo por abrir el selector. Requiere prueba física en el Galaxy S24+. La pantalla de bloqueo depende del selector de Samsung; la cubierta Smart View no está soportada.
