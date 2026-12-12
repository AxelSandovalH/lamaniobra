# Pinturas del menú

Generan las imágenes de `public/arte/menu` (cada una en vertical y, con `ancho`, en horizontal).

- `ojo.js` + `ojo.py`: medallón modelado en three.js y calculado con trazado de luz (Mitsuba).
- `pergamino.py` + `oleo.py`: escena en Mitsuba con acabado de pintura al óleo.
- `paralela.py`: grabado japonés dibujado por código.

Para repetirlas, en una carpeta de trabajo con estos archivos y las subcarpetas `m` y `out`:

1. `pip install mitsuba numpy scipy pillow` y `npm i three@0.170 esbuild`.
2. `npx esbuild modelos.js --bundle --platform=node --outfile=modelos.cjs` y `node modelos.cjs`.
3. `python ojo.py 1 420`, `python pergamino.py 1 420`, `python paralela.py`; y las tres otra vez añadiendo `ancho`. Los números son la escala y la calidad.
4. `python publicar.py <carpeta web/public/arte/menu>`.

`pergamino.py` necesita `PetitFormalScript.ttf` (Google Fonts) al lado y la fuente Segoe UI Symbol de Windows.
