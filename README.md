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

### Parada de manos (`web/src/lib/exercises/handstand.ts`)

Aquí no se cuentan repeticiones sino sostenes: el sostén arranca cuando detecta la inversión (cadera por encima del hombro, línea muñeca–tobillo vertical) y se califica al salir de ella, si duró al menos 0.8 s.

| Criterio | Peso | Bien | Mal |
|---|---|---|---|
| Línea corporal (cadera) | 40 | ≤ 10° de desviación | ≥ 25° |
| Brazos extendidos (codo) | 25 | ≥ 165° | ≤ 140° |
| Piernas estiradas (rodilla) | 25 | ≥ 165° | ≤ 140° |
| Sostén (tiempo) | 10 | ≥ 3 s | 0 s |

### Ejercicios básicos (`web/src/lib/exercises/specs.ts` y `plank.ts`)

| Ejercicio | Cuenta si | Profundidad completa | También evalúa |
|---|---|---|---|
| Sentadillas | rodilla ≤ 120° | ≤ 95° | torso, extensión, tempo |
| Zancadas | rodilla ≤ 115° y pies separados | ≤ 98° | torso, extensión, tempo |
| Dominadas | codo ≤ 100° | ≤ 70° | barbilla sobre la barra, balanceo, extensión, tempo |
| Fondos | codo ≤ 115° | ≤ 92° | torso, extensión, tempo |
| Abdominales | torso ≥ 45° | ≥ 70° | bajada completa, tempo |
| Plancha | sostén ≥ 5 s | 30 s | línea corporal, rodillas |

### Modo automático (`web/src/lib/exercises/auto.ts`)

Corre todos los analizadores a la vez. Cada uno rechaza las posturas que no son suyas y la repetición completa decide el ejercicio, así que se puede hacer una rutina entera sin tocar la pantalla.

## Agregar un ejercicio

Si es de repeticiones, basta un `RepSpec` en `specs.ts` y registrarlo en `registry.ts` y `auto.ts`.


Crea una clase que implemente `ExerciseAnalyzer` (`web/src/lib/exercises/types.ts`) con sus propios criterios y pruebas, siguiendo el modelo de `pushup.ts`.
