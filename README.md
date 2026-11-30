# sistemadetelemetria

SPA de monitoreo de flota: listado de vehículos, mapa con su última ubicación y actualización automática cada 5 segundos.

## Cómo ejecutar el frontend

Requisito: Node.js 18 o superior.

```bash
cd frontend
npm install
npm run dev
```

Se abre en `http://localhost:5173`.

Por defecto consume la API en `http://localhost:3000`. Para cambiarla, copia `frontend/.env.example` a `frontend/.env` y edita `VITE_API_URL`.

## Funcionalidades

- **Listado de vehículos:** tabla con ID, estado y hora de la última transmisión (fecha exacta y tiempo relativo).
- **Indicador de estado:** etiqueta con color e ícono.
  - Verde `●` En movimiento (`active`)
  - Amarillo `■` Detenido (`idle`)
  - Rojo `✕` Sin señal (`offline`)
- **Mapa (Leaflet + OpenStreetMap, sin API key):** un marcador por vehículo, del color de su estado. Al hacer clic se abre un popup con el ID y el estado.
- **Actualización automática:** polling a `GET /vehicles` cada 5 segundos y el texto "Última actualización: hace N segundos", que se actualiza cada segundo.

## Contrato esperado de la API

`GET /vehicles` debe responder con un arreglo (o con `{ "vehicles": [...] }`):

```json
[
  {
    "id": "VH-001",
    "status": "active",
    "lastTransmission": "2026-11-30T18:00:00.000Z",
    "lat": 6.2442,
    "lng": -75.5812
  }
]
```

## Decisiones

- **Mock data como respaldo:** si la API no responde, el frontend usa datos de prueba (`frontend/src/services/mockVehicles.js`) y muestra un aviso amarillo: "API no disponible · mostrando datos de prueba". Así el frontend se puede revisar sin el backend. Los datos de prueba simulan movimiento para que el polling y el mapa se vean en acción. Cuando la API responde, el aviso desaparece y se muestran los datos reales.
- **Leaflet sin wrapper:** se usa `leaflet` directamente, sin `react-leaflet`, para mantener las dependencias al mínimo. Los marcadores se actualizan en su lugar (no se recrean), así un popup abierto no se cierra en cada polling.
- **Sin librerías de UI:** solo React, HTML y CSS. Paleta: blanco, negro, rojo, verde y amarillo.
- **Polling con `setInterval` + `AbortController`:** si una petición tarda más de 5 segundos, se cancela antes de lanzar la siguiente para evitar respuestas desordenadas.

## Estructura del frontend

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
