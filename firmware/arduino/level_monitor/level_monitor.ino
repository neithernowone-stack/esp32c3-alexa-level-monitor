
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>

#include "config.h"
#include "secrets.h"

// ======================================
// CONFIGURACAO WIFI
// ======================================

const char* WIFI_SSID = "SEU_WIFI";
const char* WIFI_PASSWORD = "SUA_SENHA";
// WiFiClientSecure wifiClient;

// ======================================
// CONFIGURACAO MQTT
// ======================================

const char* MQTT_SERVER = "192.168.1.100";
const int MQTT_PORT = 1883;

const char* MQTT_USER = "usuario";
const char* MQTT_PASSWORD = "senha";

const char* DEVICE_ID = "esp32c3-level-001";
// PubSubClient mqtt(wifiClient);

// ======================================
// SENSORES XKC-Y25-V
// ======================================

// GPIO utilizados como entradas digitais

#define SENSOR_BAIXO GPIO_NUM_0
#define SENSOR_ALTO  GPIO_NUM_1

// true: GPIO HIGH significa liquido detectado
// false: GPIO LOW significa liquido detectado

#define SENSOR_ACTIVE_HIGH true

// Intervalo de leitura
#define READ_INTERVAL 1000

// ======================================
// OBJETOS
// ======================================

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

// ======================================
// VARIAVEIS
// ======================================

unsigned long lastRead = 0;

bool nivelBaixo = false;
bool nivelAlto = false;

String estadoNivel = "VAZIO";

// ======================================
// LEITURA DOS SENSORES
// ======================================

bool lerSensor(uint8_t pin) {

  int primeiraLeitura = digitalRead(pin);

  delay(50);

  int segundaLeitura = digitalRead(pin);

  delay(50);

  int terceiraLeitura = digitalRead(pin);

  // Verifica estabilidade
  if (primeiraLeitura != segundaLeitura ||
      segundaLeitura != terceiraLeitura) {
    return false;
  }

#if SENSOR_ACTIVE_HIGH
  return primeiraLeitura == HIGH;
#else
  return primeiraLeitura == LOW;
#endif

}

// ======================================
// CLASSIFICACAO DO NIVEL
// ======================================

void calcularNivel() {

  if (nivelAlto && !nivelBaixo) {

    estadoNivel = "FALHA";

  }

  else if (nivelAlto && nivelBaixo) {

    estadoNivel = "ALTO";

  }

  else if (nivelBaixo) {

    estadoNivel = "BAIXO";

  }

  else {

    estadoNivel = "VAZIO";

  }

}

// ======================================
// WIFI
// ======================================

void conectarWiFi() {

  Serial.print("Conectando WiFi");

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  while (WiFi.status() != WL_CONNECTED) {

    delay(500);

    Serial.print(".");

  }

  Serial.println();
  Serial.println("WiFi conectado");

  Serial.print("IP: ");
  Serial.println(WiFi.localIP());

}

// ======================================
// MQTT
// ======================================

void conectarMQTT() {

  while (!mqtt.connected()) {

    Serial.println("Conectando MQTT...");

    if (mqtt.connect(
      DEVICE_ID,
      MQTT_USER,
      MQTT_PASSWORD
    )) {

      Serial.println("MQTT conectado");

    }

    else {

      Serial.print("Erro MQTT: ");
      Serial.println(mqtt.state());

      delay(3000);

    }

  }

}

// ======================================
// PUBLICACAO MQTT
// ======================================

void publicarDados() {

  char payload[256];

  snprintf(
    payload,
    sizeof(payload),

    "{"
      "\"device_id\":\"%s\","
      "\"sensor_type\":\"XKC-Y25-V\","
      "\"overall_level\":\"%s\","
      "\"sensors\":["
        "{"
          "\"id\":\"sensor_baixo\","
          "\"active\":%s"
        "},"
        "{"
          "\"id\":\"sensor_alto\","
          "\"active\":%s"
        "}"
      "]"
    "}",

    DEVICE_ID,

    estadoNivel.c_str(),

    nivelBaixo ? "true" : "false",

    nivelAlto ? "true" : "false"
  );

  String topic = "iot/";
  topic += DEVICE_ID;
  topic += "/telemetry";

  mqtt.publish(
    topic.c_str(),
    payload,
    true
  );

  Serial.println("MQTT:");
  Serial.println(payload);

}

// ======================================
// SETUP
// ======================================

void setup() {

  Serial.begin(115200);

  pinMode(SENSOR_BAIXO, INPUT);
  pinMode(SENSOR_ALTO, INPUT);

  Serial.println();
  Serial.println("ESP32-C3 - Monitor de Nivel");

  conectarWiFi();

  mqtt.setServer(MQTT_SERVER, MQTT_PORT);

}

// ======================================
// LOOP
// ======================================

void loop() {

  if (WiFi.status() != WL_CONNECTED) {

    conectarWiFi();

  }

  
  if (!mqtt.connected()) {

    conectarMQTT();

  }
if (mqtt.connect(
    DEVICE_ID,
    MQTT_USER,
    MQTT_PASSWORD
)) {
    Serial.println("MQTT TLS conectado");
}
  mqtt.loop();

  if (millis() - lastRead >= READ_INTERVAL) {

    lastRead = millis();

    nivelBaixo = lerSensor(SENSOR_BAIXO);
    nivelAlto = lerSensor(SENSOR_ALTO);

    calcularNivel();

    Serial.println("----------------------");

    Serial.print("Nivel baixo: ");
    Serial.println(nivelBaixo);

    Serial.print("Nivel alto: ");
    Serial.println(nivelAlto);

    Serial.print("Estado: ");
    Serial.println(estadoNivel);

    publicarDados();

  }

}
