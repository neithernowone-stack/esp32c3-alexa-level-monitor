# ESP32-C3 Alexa Level Monitor

Projeto base para monitoramento de nível com ESP32-C3 e integração com Alexa.

## Estrutura

- `firmware/arduino/level_monitor/` — firmware Arduino
- `backend/` — serviços e integração de backend
- `alexa/` — configuração e habilidades da Alexa
- `docs/uml/` — diagramas UML

## Firmware

Copie `secrets.h.example` para `secrets.h` e ajuste as configurações necessárias em `config.h`.
## Arquitetura (UML 2)

<p align="center">
  <img src="docs/uml/deployment.png" alt="Diagrama de Implantação UML 2" width="900" />
</p>
