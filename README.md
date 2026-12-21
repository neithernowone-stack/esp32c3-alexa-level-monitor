# ESP32-C3 Alexa Level Monitor

Projeto base para monitoramento de nível com ESP32-C3 e tres XKC-Y25 na lateral da caixa dágua e integração com Alexa. 
Precisa instalar ("Alexa, abra caxadagua dev" e depois "Alexa, qual nivel do reservatorio") .  
Inclusive feito sobe o divino som de Vanessa Da Mata - Boa Sorte!

## Estrutura

- `firmware/arduino/level_monitor/` — firmware Arduino
- `backend/` — serviços e integração de backend
- `alexa/` — configuração e habilidades da Alexa
- `docs/uml/` — diagramas UML, falta a documentação do MQTT

## Firmware

Copie `secrets.h.example` para `secrets.h` e ajuste as configurações necessárias em `config.h`.
## Arquitetura (UML 2)

<p align="center">
  <img src="docs/uml/deployment.png" alt="Diagrama de Implantação UML 2" width="900" />
</p>
Boa sorte 🍀.
