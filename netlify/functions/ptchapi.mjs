
export default async (request) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (request.method !== "GET") {
    return new Response(
      JSON.stringify({ error: "Método não permitido" }),
      { status: 405, headers }
    );
  }

  const apiKey = process.env.PITCHAPI_API_KEY;

  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "Chave PitchAPI não configurada" }),
      { status: 500, headers }
    );
  }

  const url = new URL(request.url);
  const date = url.searchParams.get("date") ||
    new Date().toISOString().slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return new Response(
      JSON.stringify({ error: "Data inválida" }),
      { status: 400, headers }
    );
  }

  try {
    const response = await fetch(
      `https://api.pitchapi.dev/v1/date/${date}?status=all`,
      {
        headers: { "X-API-KEY": apiKey },
        signal: AbortSignal.timeout(15000)
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return new Response(
        JSON.stringify({
          error: "Erro recebido da PitchAPI",
          status: response.status,
          details: result
        }),
        { status: response.status, headers }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        source: "PitchAPI",
        date,
        data: result.data
      }),
      { status: 200, headers }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({
        error: "Falha ao contactar a PitchAPI",
        details: error.message
      }),
      { status: 502, headers }
    );
  }
};

pitchapi.mjs