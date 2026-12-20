#pragma once

constexpr unsigned long SERIAL_BAUD_RATE = 115200;
constexpr unsigned long MEASURE_INTERVAL_MS = 1000;

#ifndef CONFIG_H
#define CONFIG_H

// Identificação do dispositivo
#define DEVICE_ID "esp32c3-level-001"

// Sensores XKC-Y25-V
#define SENSOR_BAIXO 0
#define SENSOR_ALTO  1

// Polaridade apresentada pela interface ao GPIO
#define SENSOR_ACTIVE_HIGH true

// Intervalo de leitura
#define READ_INTERVAL 1000

// MQTT
#define MQTT_PORT 8883
#define MQTT_TOPIC_PREFIX "iot/"

// Limite para tentativas de conexão
#define MQTT_RECONNECT_DELAY 3000

#endif
