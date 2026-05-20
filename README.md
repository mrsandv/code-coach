# Coding Trainer 🏎️💻

Un entrenador de algoritmos gamificado, inspirado en la experiencia de Forza Motorsport, que corre totalmente en tu máquina.

## Características
- **Backend en Rust:** Rápido, seguro y eficiente.
- **Ejecución Multilenguaje:** Corre Node.js y Python en un entorno aislado (Docker).
- **AI Coach:** Feedback en tiempo real. Configúralo para usar **Ollama (Local)** o APIs de la nube.
- **Modos de Dificultad:** Easy, Normal, Hard y Survival.
- **Persistencia Local:** Tus logros y progreso se guardan en una base de datos SQLite (o Postgres si prefieres).

## Requisitos
- [Docker](https://www.docker.com/) y Docker Compose.
- (Opcional) [Ollama](https://ollama.com/) si quieres usar un modelo de IA local.

## Inicio Rápido

1. **Clona el repositorio.**
2. **Levanta el entorno:**
   ```bash
   docker compose up --build
   ```
3. **Accede a la aplicación:**
   Abre tu navegador en `http://localhost:5173`.

4. **Configura tu Coach:**
   Haz clic en el icono de engranaje (Settings) y pon tu URL de Ollama (por defecto `http://localhost:11434`) o tu API Key.

## Estructura del Proyecto
- `/frontend`: Aplicación React + Vite + Tailwind.
- `/backend`: Servidor API en Rust con Axum y SQLx.
- `docker-compose.yml`: Orquestación de los servicios.

## Modos de Juego
- **Easy:** El coach te da pistas constantes y no hay penalizaciones.
- **Normal:** Evaluación estándar.
- **Hard:** Pocas pistas, optimización requerida.
- **Survival:** ¡Próximamente! Retos contra reloj.

¡A darle átomos! 🚀
