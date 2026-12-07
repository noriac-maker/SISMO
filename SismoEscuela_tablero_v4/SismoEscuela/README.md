# SismoEscuela Lima–Callao · Tablero interactivo (versión 3)

Tablero web estilo Power BI para la gestión del riesgo sísmico en instituciones educativas públicas de Lima Metropolitana y el Callao. No necesita servidor.

## Páginas

| Página | Objetivo | Interactividad principal |
|---|---|---|
| Resumen ejecutivo | Todos | Clic en un distrito del mapa o del top 10 → ficha y sismos a ≤ 50 km |
| Sismicidad histórica | OE3 | Segmentadores (años, magnitud, profundidad, ámbito, horario) y **filtrado cruzado**: clic en años, décadas, sectores, zonas, horas, celdas del mapa de calor o rangos de magnitud filtra toda la página |
| Mapa de epicentros | OE3·OE4 | Reproducción ▶ año por año, colorear por profundidad/magnitud/zona, capas KDE y distritos, clic en distrito → radio de 50 km |
| Probabilidad por distrito | OE4 | Horizonte 1/5/10 años, M ≥ 5/6, UGEL y nivel; clic para elegir distrito y Ctrl+clic para comparar |
| Pronóstico y modelos | OE4 | Calculadora de periodo de retorno (magnitud y años), comparación y validación de modelos |
| Mi colegio | OE5·OE6 | **Reporte por colegio específico**: búsqueda por nombre o código modular en el padrón del Minedu (7 802 colegios de educación básica de Lima; públicos en verde, privados en gris), probabilidad en la ubicación del local, radio (10–100 km), autoevaluación, matriz de prioridad y acciones |
| Panel UGEL / municipio | OE6 | Selección de UGEL, distritos, lista de colegios públicos a priorizar, recomendaciones filtradas por responsable |
| Sostenibilidad | OE5 | Parámetros «what-if» (contratos UGEL, municipales y colegios): cascada y punto de equilibrio |
| Metodología y objetivos | — | CRISP-DM, cumplimiento de objetivos, embudo de datos, Looker Studio |

Cada mosaico tiene, al pasar el cursor: ⓘ cómo leerlo (con la lectura actual), ver como tabla, descargar PNG y modo foco. Los filtros activos aparecen en amarillo en la parte superior y se quitan con ×.

## Informe PDF y datos

**Informe PDF completo** (botón verde) genera **un solo informe formal** con las 9 páginas del tablero para la consulta actual (distrito, colegio y filtros): portada con la consulta e índice, y por cada página sus parámetros, indicadores, conclusión, recomendaciones, gráficos con su lectura y tablas. **PDF de esta página** genera solo la página visible. **Exportar datos** descarga el CSV para Excel.

La **consulta** (distrito y colegio) es única para todo el tablero: si elige un distrito o un colegio en cualquier página, las demás lo usan.

## Precios

Los precios y proyecciones salen del informe: planes de S/ 290, S/ 18 000 y S/ 39 500 (Tabla 22), UIT de S/ 5 500 y tope de 8 UIT = S/ 44 000, ≈ 280 IIEE por UGEL y ≈ S/ 140 por colegio con el Plan UGEL (sección 4.11) y años 1 y 2 de la Tabla 23 (exactos en el simulador). Fuera de esos escenarios, el simulador usa supuestos conservadores.

## Looker Studio

Pegue el enlace de inserción de su informe en `LOOKER_URL` dentro de `js/config.js`.

## Estructura

```
SismoEscuela/
├── index.html              Página principal
├── css/estilos.css         Estilos
├── js/app.js               Lógica de la aplicación
├── js/config.js            Configuración editable (enlace de Looker Studio, correo)
├── data/datos.js           Datos y resultados del modelo (generado por el notebook)
├── data/extra.js           Resultados complementarios (Gutenberg-Richter, zonas, silueta, validación)
├── data/colegios.js        Padrón de colegios con su probabilidad (generado por el notebook, §6.1b)
├── data/distritos.js       Límites distritales de Lima y Callao (INEI)
├── data/departamentos.js   Contorno de departamentos (contexto del mapa)
├── vendor/                 Leaflet 1.9.4, Chart.js 4.4.4, jsPDF 2.5.2 y fuente Archivo (licencias incluidas)
├── img/icono.svg
└── herramientas/            actualizar_datos.py y generar_extra.py
```

## Cómo verlo

**Opción 1 · Abrir directamente.** Haga doble clic en `index.html`. Funciona en Chrome, Edge y Firefox sin conexión; el mapa base (calles) solo aparece con internet.

**Opción 2 · Servidor local.**
```bash
cd SismoEscuela
python -m http.server 8000
# abrir http://localhost:8000
```

## Cómo publicarlo (gratis)

**Netlify Drop**: entre a https://app.netlify.com/drop y arrastre la carpeta `SismoEscuela`. En segundos obtiene un enlace público.

**GitHub Pages**:
1. Cree un repositorio y suba el contenido de la carpeta `SismoEscuela`.
2. En *Settings › Pages*, elija la rama `main` y la carpeta `/ (root)`.
3. El sitio queda en `https://<usuario>.github.io/<repositorio>/`.

**Servidor de una UGEL o municipalidad**: copie la carpeta en el directorio público del servidor web (Apache, Nginx o IIS). No requiere configuración adicional.

## Cómo actualizar los datos

1. Descargue el catálogo actualizado del IGP en Excel y reemplace `data/raw/datos_sismicos_IGP_1960-2026.xlsx` en la carpeta del proyecto (notebook).
2. Ejecute:
   ```bash
   python herramientas/actualizar_datos.py --proyecto ../Proyecto_SismoEscuela
   ```
   El script vuelve a ejecutar el notebook `SismoEscuela_CRISP-DM.ipynb` (todas las fases de CRISP-DM, incluido el reentrenamiento del modelo), copia `datos.js` y `colegios.js` a `data/` y regenera `data/extra.js`. Para actualizar el padrón de colegios, reemplace `data/raw/listado_iiee.xls` en el proyecto del notebook (exportación de ESCALE).
3. Vuelva a publicar la carpeta.

Frecuencia recomendada: mensual y después de cada sismo de magnitud 5.0 o más.

## Personalización

- Correo de contacto e institución: `js/config.js`.
- Precios y beneficios de los planes: constante `PLANES` en `js/app.js`.

## Aviso

Las probabilidades son estimaciones de largo plazo basadas en la sismicidad registrada; **no predicen la fecha, el lugar ni la magnitud de un sismo**. No reemplazan las alertas oficiales del IGP ni del INDECI.

## Créditos

Proyecto integrador de Big Data y Ciencia de Datos, Tecsup, 2026-II. Coronado Saavedra, Noria; Robles Lázaro, Jesús. Docente: López Amézquita, Raúl.
Datos: Instituto Geofísico del Perú (catálogo sísmico instrumental); INEI (límites distritales). Mapa base: © OpenStreetMap, © CARTO.
