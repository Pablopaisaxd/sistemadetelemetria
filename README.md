# sistemadetelemetria

Sistema de monitoreo de flota:

- **Backend:** API REST en Node.js + Express + SQLite que recibe coordenadas GPS y calcula el estado de cada vehículo.
- **Frontend:** SPA en React con el listado de vehículos, un mapa con su última ubicación y actualización automática cada 5 segundos.

Requisito: Node.js 20 o superior.

## Cómo ejecutar

Cada parte se levanta con 3 comandos, en terminales separadas.

**Backend** (`http://localhost:3000`):

```bash
cd backend
npm install
npm start
```

**Frontend** (`http://localhost:5173`):

```bash
cd frontend
npm install
npm run dev
```

**Opcional, datos de prueba:** con el backend corriendo, `npm run simulate` (dentro de `backend/`) envía coordenadas cada 5 segundos para 4 vehículos. VH-001 y VH-002 se mueven, VH-003 se queda quieto (pasa a "Detenido" después de 1 minuto) y VH-004 solo transmite una vez (pasa a "Sin señal" después de 2 minutos).

**Pruebas del backend:** `npm test` dentro de `backend/`.

Configuración opcional con variables de entorno:

- Backend: `PORT` (por defecto `3000`) y `DB_PATH` (por defecto `backend/data/telemetry.db`).
- Frontend: `VITE_API_URL` (por defecto `http://localhost:3000`). Ver `frontend/.env.example`.

---

## Backend — API REST

### Endpoints

| Método | Ruta | Respuesta |
| --- | --- | --- |
| `POST` | `/gps` | `201` coordenada almacenada · `400` datos inválidos |
| `GET` | `/vehicles` | `200` lista de vehículos (puede ser `[]`) |
| `GET` | `/vehicles/:id` | `200` vehículo · `404` vehículo no encontrado |
| `DELETE` | `/vehicles/:id` | `204` eliminado · `404` vehículo no encontrado |

Cualquier otra ruta responde `404`. Un JSON mal formado responde `400`.

#### `POST /gps`

```json
{ "vehicle_id": "VH-001", "lat": 4.7110, "lng": -74.0721, "timestamp": "2025-06-01T10:00:00Z" }
```

Validaciones:

| Campo | Regla |
| --- | --- |
| `vehicle_id` | texto obligatorio, no vacío (se recortan los espacios) |
| `lat` | número obligatorio entre -90 y 90 |
| `lng` | número obligatorio entre -180 y 180 |
| `timestamp` | texto obligatorio, fecha válida ISO 8601 con zona horaria (`Z` o `±HH:mm`) |

Respuesta `201`:

```json
{ "message": "Coordenada almacenada", "data": { "id": 1, "vehicle_id": "VH-001", "lat": 4.711, "lng": -74.0721, "timestamp": "2025-06-01T10:00:00.000Z" } }
```

Respuesta `400`: un mensaje legible en `error` y el detalle por campo en `details`. Se reportan todos los errores a la vez, no solo el primero.

```json
{
  "error": "El campo 'lng' es obligatorio",
  "details": [{ "field": "lng", "message": "El campo 'lng' es obligatorio" }]
}
```

#### `GET /vehicles`

```json
[
  { "vehicle_id": "VH-001", "last_lat": 4.711, "last_lng": -74.0721, "last_seen": "2025-06-01T10:00:05.000Z", "status": "En movimiento" }
]
```

### Lógica de estados

El estado se calcula al momento de cada consulta, comparando la hora actual del servidor con dos fechas guardadas por vehículo: `last_seen` (último dato recibido) y `last_moved_at` (cuándo cambió la posición por última vez).

| Estado | Condición |
| --- | --- |
| Sin señal | `last_seen` tiene más de 2 minutos |
| En movimiento | la posición cambió en los últimos 60 segundos |
| Detenido | la posición no cambia hace más de 1 minuto (y sí hubo datos en los últimos 2 minutos) |

Decisiones sobre los casos que el enunciado deja abiertos:

- **Primer dato de un vehículo:** cuenta como cambio de posición, así que el vehículo aparece "En movimiento" durante su primer minuto. Si después sigue enviando la misma coordenada, pasa a "Detenido".
- **Sin datos entre 1 y 2 minutos:** se considera "Detenido", porque la última posición conocida lleva más de 1 minuto sin cambiar y todavía no se cumple la condición de "Sin señal".
- **Comparación de coordenadas:** se comparan redondeadas a 6 decimales (~11 cm) para que el ruido de punto flotante no cuente como movimiento.
- **Fuente de la hora:** se usa el `timestamp` del GPS, no la hora en que llegó la petición. Por eso una coordenada con fecha de 2025 aparece "Sin señal" de inmediato.
- **Puntos fuera de orden:** si llega un punto con `timestamp` anterior al último conocido, se guarda en el historial pero no reemplaza la posición actual.

### Almacenamiento: SQLite

Se usa SQLite (con `better-sqlite3`) porque:

- Persiste en un archivo local (`backend/data/telemetry.db`), así que los datos sobreviven a reinicios, a diferencia de un `Map` en memoria.
- No requiere instalar ni levantar un servidor de base de datos aparte, lo que mantiene el proyecto en 3 comandos.
- Permite transacciones y claves foráneas.

Hay dos tablas:

- `vehicles`: el estado actual de cada vehículo (última posición, `last_seen`, `last_moved_at`). Así `GET /vehicles` es una consulta directa, sin recorrer el historial.
- `gps_points`: el historial completo de coordenadas, con `ON DELETE CASCADE` hacia `vehicles`.

Cada `POST /gps` actualiza ambas tablas dentro de una misma transacción. `DELETE /vehicles/:id` elimina el vehículo y, en cascada, todo su historial.

### Estructura del backend

```
backend/
├── scripts/simulate.js       # simulador de flota (opcional)
├── src/
│   ├── config/               # configuración y conexión/esquema SQLite
│   ├── controllers/          # gpsController, vehicleController
│   ├── middlewares/          # 404 y manejo de errores
│   ├── models/               # consultas SQL
│   ├── routes/               # definición de endpoints
│   ├── services/             # lógica de negocio y cálculo de estados
│   ├── validators/           # validación del payload de /gps
│   ├── app.js                # armado de la app Express
│   └── server.js             # punto de entrada
└── tests/
    ├── unit/                 # validador y cálculo de estados
    └── integration/          # endpoints HTTP contra SQLite en memoria
```

### Pregunta de reflexión: caché (Redis) + base de datos al eliminar un vehículo

Lo que hay que garantizar es que, una vez eliminado, **ningún lector vuelva a ver el vehículo**, ni desde Redis ni desde la base de datos. Además, la caché no debe "resucitarlo" después.

1. **La base de datos es la fuente de verdad.** Primero se elimina en la base de datos (vehículo e historial, en una transacción) y después se invalida la entrada en Redis (`DEL`), no al revés. Si se borrara primero la caché, una lectura concurrente podría encontrar la caché vacía, leer el vehículo de la base de datos (que aún existe) y volver a guardarlo en Redis. El vehículo quedaría "vivo" en la caché indefinidamente.
2. **Invalidar, no actualizar.** Se borra la clave en vez de escribir un valor nuevo. Así la siguiente lectura va a la base de datos y obtiene el dato correcto (o un 404).
3. **Contemplar fallos entre los dos pasos.** Si la base de datos se borra pero el `DEL` en Redis falla, la caché queda inconsistente. Para cubrirlo:
   - Reintentar la invalidación o encolarla (por ejemplo, con el patrón *outbox*: registrar el evento "vehículo eliminado" en la misma transacción de la base de datos y que un proceso lo aplique en Redis hasta lograrlo).
   - Poner siempre un TTL a las claves de caché, para que una inconsistencia tenga una duración máxima acotada.
4. **Evitar condiciones de carrera con escrituras en curso.** Si llega un `POST /gps` del mismo vehículo mientras se elimina, podría volver a crearlo en la caché. Se puede mitigar con un borrado diferido doble (*delayed double delete*: borrar la clave otra vez unos instantes después), con un *tombstone* temporal que marque el ID como eliminado, o con versionado de las entradas.
5. **Borrar todas las claves relacionadas**, no solo la del vehículo: por ejemplo, la lista cacheada de `GET /vehicles`, su última posición o los índices geoespaciales.

En resumen: la base de datos decide, la caché solo se invalida después de confirmar el borrado, y se acepta y acota (con reintentos y TTL) el tiempo en que podrían diferir.

---

## Frontend — SPA

### Funcionalidades

- **Listado de vehículos:** tabla con ID, estado y hora de la última transmisión (fecha exacta y tiempo relativo).
- **Indicador de estado:** etiqueta con color e ícono: verde `●` En movimiento, amarillo `■` Detenido y rojo `✕` Sin señal.
- **Mapa (Leaflet + OpenStreetMap, sin API key):** un marcador por vehículo, del color de su estado. Al hacer clic se abre un popup con el ID y el estado.
- **Actualización automática:** polling a `GET /vehicles` cada 5 segundos y el texto "Última actualización: hace N segundos", que se actualiza cada segundo.

### Decisiones

- **Datos reales, con mock como respaldo:** el mapa y la tabla usan los datos reales de `GET /vehicles`. Si la API no responde, el frontend usa datos de prueba (`frontend/src/services/mockVehicles.js`) y muestra un aviso amarillo: "API no disponible · mostrando datos de prueba". Así el frontend se puede revisar aunque el backend no esté corriendo. Cuando la API vuelve a responder, el aviso desaparece.
- **Leaflet sin wrapper:** se usa `leaflet` directamente, sin `react-leaflet`, para mantener las dependencias al mínimo. Los marcadores se actualizan en su lugar (no se recrean), así un popup abierto no se cierra en cada polling.
- **Popups seguros:** el contenido del popup se arma con nodos DOM y `textContent`, no con HTML en texto, porque `vehicle_id` llega de una fuente externa.
- **Sin librerías de UI:** solo React, HTML y CSS. Paleta: blanco, negro, rojo, verde y amarillo.
- **Polling con `setInterval` + `AbortController`:** si una petición tarda más de 5 segundos, se cancela antes de lanzar la siguiente para evitar respuestas desordenadas.

### Estructura del frontend

```
frontend/src/
├── components/
│   ├── common/      # StatusBadge, VehicleTable, VehicleMap
│   └── layout/      # Header
├── hooks/           # useVehicles (polling), useNow (reloj para tiempos relativos)
├── pages/           # Dashboard
├── services/        # vehiclesApi (fetch), mockVehicles (datos de prueba)
├── styles/          # global.css
└── utils/           # status (colores/etiquetas), time (formato de fechas)
```
