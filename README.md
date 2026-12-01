# Sistema de Monitoreo y Telemetría de Flotas GPS

Prototipo de un sistema que recibe coordenadas GPS de vehículos, calcula si cada uno está en movimiento, detenido o sin señal, y lo muestra en un panel web con una tabla y un mapa que se actualizan solos.

El proyecto tiene tres partes:

- **Backend:** API REST en Node.js con Express y SQLite.
- **Frontend:** SPA en React con Leaflet para el mapa.
- **Simulador:** script en Node.js que hace de flota y le envía coordenadas a la API, incluyendo algunos datos inválidos a propósito.

**Video de sustentación:** _pendiente — enlace de YouTube (no listado)_

---

## Cómo correrlo

Necesitas tener [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado y abierto.

```bash
git clone <url-del-repositorio>
cd sistemadetelemetria
docker compose up --build
```

Con eso se levantan los tres servicios:

- Panel web: <http://localhost:5173>
- API: <http://localhost:3000>
- El simulador arranca solo y empieza a mandar datos. Sus logs salen en la misma terminal.

Para detener todo: `Ctrl + C` y luego `docker compose down`. Si además quieres borrar la base de datos, usa `docker compose down -v`.

<details>
<summary>Sin Docker (con Node.js 20 o superior)</summary>

Cada parte en su propia terminal:

```bash
cd backend && npm install && npm start
cd frontend && npm install && npm run dev
cd simulator && npm start
```

</details>

---

## Arquitectura

```
simulador  ──POST /gps──▶  backend (Express + SQLite)  ──SSE /vehicles/stream──▶  frontend (React + Leaflet)
                                                        ◀──GET /vehicles cada 5 s──   (respaldo si SSE falla)
```

Elegí Node.js para todo porque es el lenguaje con el que me siento más cómodo. Así el backend, el simulador y el frontend comparten el mismo lenguaje, y me pude concentrar en la lógica en vez de estar cambiando de herramienta.

El backend está organizado por capas, cada una con una sola responsabilidad:

- **routes:** define los endpoints.
- **controllers:** recibe la petición y arma la respuesta HTTP.
- **validators:** valida el payload de `/gps`.
- **services:** la lógica de negocio. Aquí se calcula el estado de cada vehículo.
- **models:** las consultas SQL.

Lo separé así para que cada pieza se pueda probar sola. Por ejemplo, la lógica de estados se prueba sin levantar el servidor.

```
backend/
├── src/
│   ├── config/          # configuración y esquema de SQLite
│   ├── controllers/
│   ├── middlewares/     # 404 y manejo de errores
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── validators/
│   ├── app.js
│   └── server.js
└── tests/               # unitarias e integración
frontend/src/
├── components/          # StatusBadge, VehicleTable, VehicleMap, Header
├── hooks/               # useVehicles (SSE con respaldo de polling), useNow (reloj)
├── pages/               # Dashboard
├── services/            # llamadas a la API y datos de respaldo
├── styles/
└── utils/               # colores de estado y formato de fechas
simulator/src/
├── config.js            # flota, frecuencia y tasa de errores
├── payloads.js          # movimiento y generación de payloads
└── index.js
```

---

## Backend — API REST

### Endpoints

| Método | Ruta | Respuestas |
| --- | --- | --- |
| `POST` | `/gps` | `201` coordenada almacenada · `400` datos inválidos |
| `GET` | `/vehicles` | `200` lista (puede ser `[]`) |
| `GET` | `/vehicles/stream` | `200` stream SSE con la lista de vehículos (ver [Actualización en tiempo real](#actualización-en-tiempo-real-sse)) |
| `GET` | `/vehicles/:id` | `200` vehículo · `404` vehículo no encontrado |
| `DELETE` | `/vehicles/:id` | `204` eliminado · `404` vehículo no encontrado |

Además, cualquier ruta que no exista responde `404`, un JSON mal formado responde `400` y un error inesperado responde `500` sin tumbar el servidor.

### Validaciones de `POST /gps`

```json
{ "vehicle_id": "VH-001", "lat": 4.7110, "lng": -74.0721, "timestamp": "2025-06-01T10:00:00Z" }
```

- `vehicle_id`: texto obligatorio y no vacío. Le quito los espacios de los extremos.
- `lat`: número obligatorio entre -90 y 90.
- `lng`: número obligatorio entre -180 y 180.
- `timestamp`: fecha válida en ISO 8601 y con zona horaria (`Z` o `-05:00`).

Si algo falla, la API devuelve `400` con un mensaje que dice qué campo está mal. Si hay varios errores los devuelve todos juntos, para no tener que corregir uno por uno:

```json
{
  "error": "El campo 'lng' es obligatorio",
  "details": [{ "field": "lng", "message": "El campo 'lng' es obligatorio" }]
}
```

Algunas decisiones que tomé con la validación:

- Una coordenada enviada como texto (`"lat": "4.7"`) se rechaza. El enunciado pide `number`, y aceptarla sería esconder un error del cliente.
- Exijo la zona horaria en el `timestamp`. Sin ella no se puede saber a qué hora real se refiere el dato.
- Reviso que la fecha exista de verdad. JavaScript acepta cosas como el 30 de febrero y las convierte en otra fecha sin avisar.

### Lógica de estados

El estado no se guarda: se calcula cada vez que se consulta, comparando la hora actual con dos fechas que sí guardo por vehículo. `last_seen` es el último dato recibido y `last_moved_at` es la última vez que cambió la posición.

- **Sin señal:** el último dato tiene más de 2 minutos.
- **En movimiento:** la posición cambió en los últimos 60 segundos.
- **Detenido:** la posición lleva más de 1 minuto sin cambiar.

Calcularlo al momento de la consulta evita tener que correr un proceso en segundo plano que vaya cambiando estados. Si un vehículo deja de transmitir, en la siguiente consulta ya sale como "Sin señal".

El enunciado deja algunos casos abiertos y los resolví así:

- **Primer dato de un vehículo:** lo cuento como cambio de posición, así que el vehículo sale "En movimiento" durante su primer minuto.
- **Sin datos entre 1 y 2 minutos:** sale "Detenido". Su última posición lleva más de un minuto igual y todavía no cumple la condición de "Sin señal".
- **Comparación de coordenadas:** las comparo redondeadas a 6 decimales (unos 11 cm), para que una diferencia mínima de punto flotante no cuente como movimiento.
- **Hora de referencia:** uso el `timestamp` que manda el GPS, no la hora en que llega la petición. Por eso el ejemplo del enunciado, que es de 2025, sale "Sin señal" de una vez.
- **Datos que llegan desordenados:** si llega un punto con fecha anterior al último conocido, lo guardo en el historial pero no reemplaza la posición actual.

### Almacenamiento

Usé SQLite (con `better-sqlite3`) por tres razones:

- Los datos sobreviven a un reinicio, cosa que no pasa con un `Map` en memoria.
- No hay que instalar ni levantar un servidor de base de datos aparte.
- Tiene transacciones y claves foráneas.

Hay dos tablas:

- `vehicles` guarda el estado actual de cada vehículo. Así `GET /vehicles` es una consulta directa y no tiene que recorrer todo el historial.
- `gps_points` guarda todas las coordenadas recibidas.

Cada `POST /gps` escribe en las dos tablas dentro de una misma transacción, así nunca quedan desincronizadas. `DELETE /vehicles/:id` borra el vehículo y, por la clave foránea con `ON DELETE CASCADE`, también todo su historial.

---

## Pregunta de reflexión

> Si en un sistema real existiera tanto un caché (Redis) como una base de datos persistente, ¿qué deberías garantizar al eliminar un vehículo para evitar inconsistencias entre ambos?

Lo principal es que, después de eliminarlo, nadie vuelva a ver ese vehículo, ni leyendo de Redis ni de la base de datos. Y que la caché no lo "reviva" un rato después.

Para eso, la base de datos tiene que ser la que manda. Primero borraría el vehículo en la base de datos y solo después invalidaría la clave en Redis. Si lo hago al revés, puede pasar esto: borro la caché, entra una consulta justo en ese momento, no encuentra nada en Redis, va a la base de datos (donde el vehículo todavía existe) y lo vuelve a guardar en la caché. El vehículo quedaría vivo en Redis aunque ya no exista.

También borraría la clave en vez de actualizarla. Así la siguiente lectura va a la base de datos y obtiene la respuesta correcta, que en este caso sería un 404.

Hay que pensar además en qué pasa si el segundo paso falla, por ejemplo si se borra en la base de datos pero Redis no responde. Ahí haría dos cosas:

- Reintentar la invalidación, o dejarla registrada en una cola para que se aplique después.
- Ponerle siempre un tiempo de expiración (TTL) a las claves de la caché, para que una inconsistencia no dure para siempre.

Por último, tendría en cuenta dos detalles más:

- Si al mismo tiempo llega un dato GPS del vehículo que se está borrando, podría volver a crearlo en la caché. Una forma de evitarlo es marcar el ID como eliminado por un tiempo corto.
- No basta con borrar la clave del vehículo. También hay que borrar todo lo cacheado que lo incluya, como la lista de `GET /vehicles`.

---

## Frontend — Panel de control

- **Listado:** una tabla con el ID, el estado y la hora de la última transmisión, mostrada como fecha exacta y como "hace X segundos".
- **Indicador de estado:** cada estado tiene color, ícono y texto. Verde `●` para En movimiento, amarillo `■` para Detenido y rojo `✕` para Sin señal. Puse ícono además del color para que se distinga aunque alguien no diferencie bien los colores.
- **Mapa:** usa Leaflet con mapas de OpenStreetMap, sin API key. Cada vehículo es un marcador del color de su estado, y al hacer clic muestra el ID y el estado.
- **Actualización automática:** el panel se actualiza solo por SSE. Si el stream falla, consulta `GET /vehicles` cada 5 segundos. En los dos casos muestra "Última actualización: hace N segundos" y una etiqueta que dice si está en "Tiempo real (SSE)" o en "Polling cada 5 s".

### Actualización en tiempo real (SSE)

Para el bonus cambié el polling por **Server-Sent Events**, pero dejé el polling como respaldo.

**Cómo funciona:**

- El frontend abre una conexión a `GET /vehicles/stream` con `EventSource`, que ya viene en el navegador.
- El backend manda la lista completa de vehículos en tres momentos: al conectarse, cada vez que llega un `POST /gps` válido o se elimina un vehículo, y cada 5 segundos aunque no haya cambios. Este último envío existe porque un vehículo puede pasar a "Sin señal" justamente porque no llegan datos, y sin él el panel no se enteraría.
- Si la conexión falla, el panel pasa a polling cada 5 segundos. Cuando la API vuelve a responder, se reconecta solo a SSE.

**Por qué SSE y no WebSockets:**

- **La comunicación es en un solo sentido.** El panel solo recibe datos y nunca le manda nada al servidor por ese canal (los GPS llegan por `POST /gps`). SSE está hecho justo para eso. WebSockets sirve cuando las dos partes tienen que hablarse todo el tiempo, como en un chat o un juego, y aquí sería usar una herramienta más grande de lo necesario.
- **Es HTTP normal.** Un endpoint SSE es una respuesta HTTP que no se cierra. Usa la misma ruta, el mismo CORS y el mismo Express que el resto de la API. WebSockets necesita cambiar de protocolo y, en Node, normalmente una librería extra como `ws` o `socket.io`.
- **El navegador se reconecta solo.** `EventSource` reintenta la conexión automáticamente (el backend le indica esperar 3 segundos con `retry: 3000`). Con WebSockets esa lógica la tendría que escribir yo.
- **Menos código que mantener.** Del lado del servidor son unas 50 líneas sin dependencias, y del lado del cliente, unas 5.

SSE también tiene limitaciones, y las tuve en cuenta:

- Solo manda texto, y por eso envío JSON.
- El navegador limita a unas 6 las conexiones abiertas por dominio con HTTP/1.1, así que tener muchas pestañas del panel abiertas podría ser un problema.

Para este panel ninguna de las dos importa. Si el día de mañana el panel tuviera que mandarle órdenes a los vehículos en tiempo real, ahí sí pasaría a WebSockets.

**Por qué mandar la lista completa y no solo el vehículo que cambió:** con 5 vehículos la lista pesa menos de 1 KB, y así el frontend no tiene que ir armando el estado a partir de cambios sueltos, que es donde suelen aparecer bugs. Con miles de vehículos sí convendría mandar solo los cambios.

Decisiones del frontend:

- **Datos en tiempo real, con datos de prueba como respaldo.** El mapa y la tabla usan los datos reales de la API. Si la API no responde, el panel muestra datos de prueba con un aviso amarillo ("API no disponible · mostrando datos de prueba"), en vez de quedarse vacío o romperse. Lo hice así para poder trabajar el frontend antes de tener el backend listo, y lo dejé porque deja claro cuándo hay un problema de conexión.
- **Leaflet directo, sin `react-leaflet`.** Es una dependencia menos. Además, los marcadores se mueven en vez de recrearse en cada consulta, así un popup abierto no se cierra cada 5 segundos.
- **Popup armado con nodos DOM.** El contenido se arma con `textContent` y no metiendo el texto directo en HTML, porque el `vehicle_id` viene de afuera y podría traer código.
- **Peticiones que no se cruzan.** En modo polling, si una consulta tarda más de 5 segundos, la cancelo antes de lanzar la siguiente, para que una respuesta vieja no pise a una nueva.
- **Sin librerías de UI:** solo React y CSS.

---

## Simulador de telemetría

Es un script independiente (`simulator/`) que no tiene dependencias, porque usa el `fetch` que ya trae Node. Simula 5 vehículos en Bogotá, dentro de la zona sugerida (lat 4.60–4.75, lng -74.20 a -73.95):

| Vehículo | Comportamiento | Estado que se ve en el panel |
| --- | --- | --- |
| VH-001, VH-002, VH-003 | se mueven en cada envío | En movimiento |
| VH-004 | manda siempre la misma coordenada | Detenido, después del primer minuto |
| VH-005 | se mueve, pero deja de transmitir después de 6 envíos | Sin señal, después de unos 2 minutos |

- **Frecuencia:** cada vehículo corre su propio ciclo y espera un tiempo aleatorio de 3 a 5 segundos entre envíos, así no llegan todos al mismo tiempo.
- **Movimiento:** en cada envío sumo un delta aleatorio pequeño a lat y lng, sin salirme de la zona de Bogotá.
- **Inyección de errores:** cerca del 10% de los requests van con datos inválidos, elegidos al azar entre:
  - campo faltante;
  - `vehicle_id` vacío;
  - `lat` o `lng` fuera de rango;
  - `lat` como texto;
  - `timestamp` mal formado.
- **Verificación:** el simulador revisa que la API responda `400` a los inválidos y `201` a los válidos, y avisa si llega algo distinto.
- **No se cae:** si la API no está disponible, registra el error y sigue intentando.
- **Resumen al salir:** al detenerlo con `Ctrl + C` muestra cuántos requests mandó, el porcentaje de inválidos y cuántos rechazó la API.

---

## Pruebas

El backend tiene 23 pruebas con el runner que ya trae Node (`node:test`), sin librerías extra:

- **Unitarias:** cubren el validador y el cálculo de estados, incluyendo los casos límite de 60 y 120 segundos.
- **De integración:** levantan la API con una base de datos SQLite en memoria y prueban cada escenario HTTP del enunciado. También prueban el stream SSE: que mande la lista al conectarse, que avise cuando llega o se elimina un vehículo y que un payload inválido no dispare ningún evento.

```bash
cd backend
npm install
npm test
```

---

## Reporte de IA

### 1. ¿Qué herramientas de IA usaste?

Usé **Cursor** con su agente (modelo Claude) dentro del editor. Lo usé tanto para generar código como para correr comandos, ejecutar las pruebas y revisar el panel en el navegador.

### 2. ¿Para qué tareas específicas te apoyaste en la IA?

- Armar la estructura de carpetas del backend y del frontend.
- Generar la base del proyecto en React con Vite y la integración con Leaflet.
- Escribir el validador de `POST /gps` y las pruebas unitarias y de integración.
- Escribir el simulador: el movimiento aleatorio y los tipos de payload inválido.
- Escribir los Dockerfile y el `docker-compose.yml`.
- Implementar el endpoint SSE y el cambio automático entre SSE y polling en el frontend.
- Hacer un primer borrador de este README, que después ajusté.

Las decisiones las tomé yo: el stack, usar SQLite, la paleta de colores, que todo se pudiera correr con máximo 3 comandos, usar Docker y cómo resolver los casos de estado que el enunciado deja abiertos. Antes de dar algo por bueno lo revisaba contra el documento de la prueba.

### 3. ¿Qué error de la IA encontraste y cómo lo corregiste?

**El formato de datos no coincidía con el enunciado.** Hice el frontend primero, y la IA inventó su propio formato para los vehículos: `id`, `lastTransmission` y estados en inglés (`active`, `idle`). Cuando pasé al backend y lo comparé con el documento, vi que el enunciado pide otros nombres (`vehicle_id`, `last_seen`, `last_lat`, `last_lng`) y los estados en español ("En movimiento", "Detenido", "Sin señal"). Si no lo reviso, el panel no habría mostrado nada con la API real. Lo corregí adaptando el frontend al formato del enunciado.

**Un riesgo de seguridad en el popup del mapa.** La primera versión armaba el contenido del popup pegando el `vehicle_id` directamente dentro de un texto HTML. Con datos de prueba no pasaba nada, pero cuando el ID empezó a llegar desde la API, cualquiera que hiciera un `POST /gps` con un ID que tuviera código podía inyectarlo en el panel. Lo cambié para armar el popup con nodos del DOM y `textContent`, que trata el ID como texto plano.

**El primer simulador no cumplía todos los requisitos.** La primera versión mandaba datos cada 5 segundos exactos, no tenía inyección de errores y se cerraba si la API no estaba arriba. Al revisarlo contra la sección 03.3 del documento lo corregí: ahora el intervalo es aleatorio entre 3 y 5 segundos, cerca del 10% de los requests son inválidos y el simulador sigue intentando aunque la API se caiga.
