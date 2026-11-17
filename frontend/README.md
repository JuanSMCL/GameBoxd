# Frontend

SPA de GameBoxd en HTML5 + TypeScript, sin framework, con Vite como servidor de
desarrollo y empaquetador.

## Puesta en marcha (local)

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Tienen que estar arrancados el API Gateway (3000) y, detrás, los dos microservicios.
En desarrollo, Vite reenvía `/api/*` al Gateway (ver `vite.config.ts`), así que el
frontend nunca escribe el host del backend.

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga automática |
| `npm run typecheck` | Comprueba los tipos |
| `npm run build` | Comprueba tipos y genera la versión de producción en `dist/` |
| `npm run preview` | Sirve `dist/` para probar la versión de producción |

## Estructura

```
index.html               página única; todo se dibuja dentro de #app
src/
├── main.ts              cabecera, registro de rutas y arranque
├── router.ts            router por hash (#/library, #/game/1942) con rutas protegidas
├── auth.ts              token en localStorage y usuario actual
├── types.ts             tipos de las respuestas de la API
├── dom.ts               h() para crear elementos de forma segura, debounce, fechas
├── styles.css           tema oscuro (variables en :root)
├── api/
│   ├── client.ts        fetch + token + errores (ApiError) + sesión caducada
│   └── endpoints.ts     una función por endpoint del Gateway
├── components/          piezas reutilizables
│   ├── gameCard.ts      portada, tarjeta y rejilla de juegos
│   ├── rating.ts        estrellas y selector de puntuación (0.5 a 5)
│   ├── status.ts        estados de la biblioteca (etiquetas y selector)
│   └── feedback.ts      cargando, errores, avisos (toast) y estados vacíos
└── views/               una función por pantalla
    ├── auth.ts          #/login y #/register
    ├── home.ts          #/          resumen, jugando ahora, populares
    ├── search.ts        #/search    búsqueda en IGDB
    ├── gameDetail.ts    #/game/:igdbId  detalle, biblioteca, valoración, reseñas
    ├── library.ts       #/library   filtros, estado, favorito, quitar
    ├── reviews.ts       #/reviews   mis valoraciones
    └── stats.ts         #/stats     estadísticas con gráficos de barras en CSS
```

## Decisiones

- **Sin framework**: vistas como funciones que reciben un contenedor y lo rellenan.
- **Router por hash**: no necesita configuración en el servidor y cada pantalla tiene su URL.
- **Seguridad (XSS)**: los datos de la API se insertan siempre como texto (`h()` / `textContent`),
  nunca con `innerHTML`. Una reseña con `<script>` se muestra como texto.
- **Errores**: el Gateway devuelve siempre `{ error: { code, message, details } }`;
  `ApiError` lo transforma y `errorBox()` lo muestra (con los campos inválidos, si los hay).
- **Sesión caducada**: ante un 401 con sesión iniciada se borra el token y se vuelve al login.
- **Añadir y valorar desde la búsqueda**: se envía `igdb_id` y el Gateway importa el juego.
