## Telemetria MQTT

O nó **ESP32-C3** (`firmware/arduino/level_monitor/`) lê os sensores de nível (`lower` / `upper`) e publica o estado do reservatório em um broker **MQTT sobre TLS** (porta `8883`), para ingestão/atualização na tabela `ReservatorioEstado` (`us-east-1`).

### Tópico sugerido
- `reservatorio/telemetry/<deviceId>` (ex.: `reservatorio/telemetry/reservatorio-01`)

### Payload JSON de exemplo
```json
{
  "deviceId": "reservatorio-01",
  "level": "INTERMEDIARIA",
  "trend": "ENCHENDO",
  "lower": true,
  "upper": false,
  "online": true,
  "sampleAt": "2026-12-20T22:06:00.000Z",
  "receiveAt": "2026-12-20T22:06:00.000Z"
}
