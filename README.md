# La Maniobra

Plataforma de entrenamiento remoto de calistenia con IA: detección de postura, corrección en vivo y calificación de cada repetición.

## Estructura

- `web/` — App web (Next.js + TypeScript + Tailwind). La detección de pose corre en el navegador con [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker); el video no sale del dispositivo.

## Correr en local

```bash
cd web
npm install
npm run dev     # http://localhost:3000
npm test        # pruebas de la lógica de ejercicios
```

## Cómo funciona

1. **Detección** (`web/src/lib/pose/landmarker.ts`): MediaPipe entrega 33 puntos del cuerpo por cuadro.
2. **Análisis** (`web/src/lib/exercises/pushup.ts`): se calculan ángulos (codo, línea hombro–cadera–tobillo, rodilla), una máquina de estados cuenta repeticiones y cada repetición se califica de 0 a 100.
3. **Criterios del instructor**: todos los umbrales y pesos están en `PUSHUP_CRITERIA`. Ajústalos con el instructor tras probar con alumnos reales.

| Criterio | Peso | Bien | Mal |
|---|---|---|---|
| Profundidad (codo) | 40 | ≤ 90° | ≥ 120° (no cuenta) |
| Línea corporal (cadera) | 40 | ≤ 10° de desviación | ≥ 25° |
| Extensión arriba | 10 | ≥ 165° | ≤ 150° |
| Tempo | 10 | ≥ 1 s por rep | ≤ 0.5 s |
| Rodillas dobladas | −10 | — | < 155° |

## Agregar un ejercicio

Crea una clase que implemente `ExerciseAnalyzer` (`web/src/lib/exercises/types.ts`) con sus propios criterios y pruebas, siguiendo el modelo de `pushup.ts`.
