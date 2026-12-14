# Pinturas del menú

Generan las imágenes de `public/arte/menu`. Todas se dibujan por código, con pincel de tinta
(`tinta.py`) al estilo del grabado japonés. El movimiento (mar, nubes, brillo del rubí, llama y
signos) no está aquí: lo hacen `Estampa.tsx` y `Grove.tsx` en el navegador.

- `paisaje.py` + `flora.py`: el paisaje por capas (cielo, luna con el volcán nevado, nubes, pinos, suelo y los árboles de enfrente).
- `mueble.py` + `emblema.json`: el butsudan, con su madera y sus herrajes de oro. El JSON es el trazo del logotipo, sacado de `components/brand/geometry.ts`.
- `ocaso.py`: el mundo dentro de la pintura de Entrenar (cielo, sol, nubes de opción y el dragón en piezas). Va en `public/arte/ocaso`; el movimiento lo hace `Ocaso.tsx`.
- `vigilia.py`: el mundo dentro de la pintura de Análisis (noche, luna, halo, escalones de energía y nubes moradas). Va en `public/arte/vigilia`; el movimiento lo hace `Vigilia.tsx`.
- `fondos.py`: el fondo de cada tabla.
- `collar.py`: el collar del ojo. Con `ojo` o `rubi` saca el amuleto y el rubí por separado, para que pueda mirar.
- `paralela.py` + `paralela-junta.py`: la paralela en tres capas (tapa de atrás, barra y tapa de enfrente), para que el mar pase entre ellas.
- `pergamino.py`: el pergamino sobre su cojín y, aparte, la vela sin llama.

Para repetirlas, en una carpeta de trabajo con estos archivos y una subcarpeta `out`:

1. `pip install numpy scipy pillow skia-python`.
2. `python paisaje.py`, `python mueble.py`, `python ocaso.py`, `python vigilia.py`, `python fondos.py`, `python collar.py`, `python collar.py ojo` y `python collar.py rubi`.
3. `python pergamino.py rollo` y `python pergamino.py vela`.
4. `python paralela.py atras b`, `python paralela.py atras n`, lo mismo con `barra` y `frente`, y al final `python paralela-junta.py`.
5. Copiar los `.webp` de `out` a `web/public/arte/menu`. Los de `ocaso.py` van en `web/public/arte/ocaso`, y `ocaso-cielo` y `ocaso-sol` pierden el prefijo. Los de `vigilia.py`, `amuleto` y `rubi` van en `web/public/arte/vigilia`, y `vigilia-noche` pierde el prefijo.

`pergamino.py` necesita `PetitFormalScript.ttf` (Google Fonts) al lado.
