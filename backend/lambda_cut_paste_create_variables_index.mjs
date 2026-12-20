import {
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand
} from "@aws-sdk/client-dynamodb";

import crypto from "node:crypto";

const db = new DynamoDBClient({});

// Configurações idênticas ao seu SELECT do DynamoDB
const TABLE_NAME = process.env.TABLE_NAME || "ReservatorioEstado";
const DEVICE_ID = process.env.DEVICE_ID || "reservatorio-01"; 
const DEVICE_TOKEN = process.env.DEVICE_TOKEN;
const SKILL_ID = process.env.SKILL_ID || "";

const STALE_MINUTES = Number.isFinite(Number(process.env.STALE_MINUTES))
  ? Number(process.env.STALE_MINUTES)
  : 10;

// --------------------------------------------------
// FUNÇÕES AUXILIARES
// --------------------------------------------------

function httpResponse(statusCode, data) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(data)
  };
}

function getHeaderCaseInsensitive(headers, name) {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) return value;
  }
  return undefined;
}

function validateToken(received) {
  if (!DEVICE_TOKEN || typeof received !== "string" || !received) {
    return false;
  }

  const a = Buffer.from(DEVICE_TOKEN, "utf8");
  const b = Buffer.from(received, "utf8");

  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}

function calculateLevel(lower, upper) {
  if (lower === false && upper === false) {
    return "MUITO_VAZIA";
  }

  if (lower === true && upper === false) {
    return "INTERMEDIARIA";
  }

  if (lower === true && upper === true) {
    return "CHEIA";
  }

  return "FALHA";
}

function levelRank(level) {
  const ranks = {
    MUITO_VAZIA: 0,
    INTERMEDIARIA: 1,
    CHEIA: 2
  };

  return ranks[level] ?? -1;
}

// --------------------------------------------------
// RECEBIMENTO DOS DADOS DO ESP32-C3
// --------------------------------------------------

async function receiveTelemetry(event) {
  const token = getHeaderCaseInsensitive(event.headers, "x-device-token");

  if (!validateToken(token)) {
    return httpResponse(401, {
      error: "Unauthorized"
    });
  }

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64").toString("utf8")
    : (event.body || "{}");

  let data;
  try {
    data = JSON.parse(rawBody);
  } catch {
    return httpResponse(400, {
      error: "Invalid JSON"
    });
  }

  if (
    typeof data.lower !== "boolean" ||
    typeof data.upper !== "boolean"
  ) {
    return httpResponse(400, {
      error: "lower e upper devem ser booleanos"
    });
  }

  const level = calculateLevel(data.lower, data.upper);

  if (level === "FALHA") {
    return httpResponse(422, {
      error: "Combinação inconsistente dos sensores"
    });
  }

  const now = new Date();
  const sampleAt = now.toISOString();

  const previous = await getTankState();

  let trend = "INDEFINIDA";

  if (previous && previous.level !== "FALHA") {
    const oldRank = levelRank(previous.level);
    const newRank = levelRank(level);

    if (newRank > oldRank) {
      trend = "ENCHENDO";
    } else if (newRank < oldRank) {
      trend = "ESVAZIANDO";
    } else {
      trend = previous.trend || "ESTAVEL";
    }
  }

  // Grava exatamente no deviceId 'reservatorio-01'
  await db.send(new PutItemCommand({
    TableName: TABLE_NAME,
    Item: {
      deviceId: { S: DEVICE_ID }, 
      lower: { BOOL: data.lower },
      upper: { BOOL: data.upper },
      level: { S: level },
      trend: { S: trend },
      online: { BOOL: true },
      sampleAt: { S: sampleAt },
      receiveAt: { S: sampleAt }
    }
  }));

  return httpResponse(200, {
    success: true,
    level,
    trend,
    sampleAt
  });
}

// --------------------------------------------------
// CONSULTA AO DYNAMODB (AJUSTADO PARA O SEU SELECT)
// --------------------------------------------------

async function getTankState() {
  // Equivale a: SELECT * FROM "ReservatorioEstado" WHERE deviceId = 'reservatorio-01'
  const result = await db.send(new GetItemCommand({
    TableName: TABLE_NAME,
    Key: {
      deviceId: { S: DEVICE_ID }
    },
    ConsistentRead: true
  }));

  if (!result.Item) return null;

  const item = result.Item;

  return {
    lower: item.lower?.BOOL,
    upper: item.upper?.BOOL,
    level: item.level?.S,
    trend: item.trend?.S,
    sampleAt: item.sampleAt?.S || item.sampledAt?.S
  };
}

// --------------------------------------------------
// TEXTO DA RESPOSTA ALEXA
// --------------------------------------------------

function makeAlexaSpeech(state) {
  if (!state) {
    return "Ainda não recebi nenhuma leitura da caixa d'água.";
  }

  const rawDate = state.sampleAt || state.sampledAt;
  const sampleDate = new Date(rawDate);
  const age = Date.now() - sampleDate.getTime();

  if (
    !Number.isFinite(age) ||
    age < -300000 ||
    age > STALE_MINUTES * 60 * 1000
  ) {
    return "Não consigo confirmar o nível atual. A última leitura está desatualizada ou o monitor está sem comunicação.";
  }

  switch (state.level) {
    case "CHEIA":
      return "A caixa d'água está cheia.";

    case "INTERMEDIARIA":
      if (state.trend === "ESVAZIANDO") {
        return "A caixa está com nível intermediário e está esvaziando.";
      }

      if (state.trend === "ENCHENDO") {
        return "A caixa está com nível intermediário e está enchendo.";
      }

      return "A caixa está com nível intermediário.";

    case "MUITO_VAZIA":
      return "Atenção! A caixa d'água está muito vazia.";

    default:
      return "Não consegui determinar o nível da caixa d'água.";
  }
}

// --------------------------------------------------
// RESPOSTA DO ALEXA CUSTOM SKILL
// --------------------------------------------------

function alexaResponse(speech, { shouldEndSession = false, reprompt } = {}) {
  const response = {
    outputSpeech: {
      type: "PlainText",
      text: speech
    },
    shouldEndSession
  };

  if (!shouldEndSession && reprompt) {
    response.reprompt = {
      outputSpeech: {
        type: "PlainText",
        text: reprompt
      }
    };
  }

  return {
    version: "1.0",
    response
  };
}

async function handleAlexa(event) {
  const applicationId =
    event.session?.application?.applicationId ||
    event.context?.System?.application?.applicationId;

  if (SKILL_ID && applicationId !== SKILL_ID) {
    return alexaResponse(
      "Não foi possível autorizar esta solicitação.",
      { shouldEndSession: true }
    );
  }

  const request = event.request || {};

  if (request.type === "SessionEndedRequest") {
    return {
      version: "1.0",
      response: {}
    };
  }

  if (request.type === "LaunchRequest") {
    return alexaResponse(
      "Monitor da caixa d'água ativado. Pergunte qual é o nível.",
      {
        shouldEndSession: false,
        reprompt: "Qual é o nível da caixa d'água?"
      }
    );
  }

  if (request.type === "IntentRequest") {
    const intentName = request.intent?.name;

    if (intentName === "GetTankLevelIntent") {
      const state = await getTankState();
      return alexaResponse(makeAlexaSpeech(state), {
        shouldEndSession: true
      });
    }

    if (intentName === "AMAZON.HelpIntent") {
      return alexaResponse(
        "Você pode perguntar: qual é o nível da caixa d'água?",
        {
          shouldEndSession: false,
          reprompt: "Qual é o nível da caixa d'água?"
        }
      );
    }

    if (
      intentName === "AMAZON.StopIntent" ||
      intentName === "AMAZON.CancelIntent"
    ) {
      return alexaResponse("Até logo.", { shouldEndSession: true });
    }

    if (intentName === "AMAZON.FallbackIntent") {
      return alexaResponse(
        "Desculpe, não entendi. Pergunte qual é o nível da caixa d'água.",
        {
          shouldEndSession: false,
          reprompt: "Qual é o nível da caixa d'água?"
        }
      );
    }
  }

  return alexaResponse(
    "Desculpe, não entendi. Pergunte qual é o nível da caixa d'água.",
    {
      shouldEndSession: false,
      reprompt: "Qual é o nível da caixa d'água?"
    }
  );
}

// --------------------------------------------------
// HANDLER PRINCIPAL
// --------------------------------------------------

export const handler = async (event) => {
  try {
    if (event.requestContext?.http) {
      const method = event.requestContext.http.method;
      const path = event.rawPath || "/";

      if (method === "POST" && path === "/telemetry") {
        return await receiveTelemetry(event);
      }

      return httpResponse(404, {
        error: "Endpoint not found"
      });
    }

    if (event.request) {
      return await handleAlexa(event);
    }

    return httpResponse(400, {
      error: "Unsupported event"
    });
  } catch (error) {
    console.error("Erro na Lambda:", error?.message || error);

    if (event?.request) {
      return alexaResponse(
        "Desculpe, ocorreu um problema ao consultar o nível da caixa d'água.",
        { shouldEndSession: true }
      );
    }

    return httpResponse(500, {
      error: "Internal server error"
    });
  }
};
