#include "config.h"

void setup() {
  Serial.begin(SERIAL_BAUD_RATE);
}

void loop() {
  // TODO: implementar leitura do sensor de nível e publicação do estado.
  delay(MEASURE_INTERVAL_MS);
}
