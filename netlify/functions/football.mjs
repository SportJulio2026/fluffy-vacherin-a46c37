export default async (req) => {
  // Only allow GET and HEAD requests
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      {
        status: 405,
        headers: {
          'Content-Type': 'application/json',
          'Allow': 'GET, HEAD',
        },
      }
    );
  }

  // Verify API Key presence
  const apiKey = process.env.Sport_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error: 'Chave de API (Sport_API_KEY) não configurada no servidor.',
        results: 0,
        response: [],
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const incomingUrl = new URL(req.url);
    const liveParam = incomingUrl.searchParams.get('live');
    const dateParam = incomingUrl.searchParams.get('date');

    const targetUrl = new URL('https://v3.football.api-sports.io/fixtures');

    if (liveParam) {
      targetUrl.searchParams.set('live', liveParam);
    } else if (dateParam) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(dateParam)) {
        return new Response(
          JSON.stringify({
            error: 'Formato de data inválido. Use AAAA-MM-DD (ex: 2026-11-25).',
            results: 0,
            response: [],
          }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
      targetUrl.searchParams.set('date', dateParam);
    } else {
      // Default to live=all when no query parameter is provided
      targetUrl.searchParams.set('live', 'all');
    }

    const apiRes = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: {
        'x-apisports-key': apiKey,
        'Accept': 'application/json',
      },
    });

    if (!apiRes.ok) {
      let errorMessage = `Erro na API-Sports (código ${apiRes.status}).`;
      if (apiRes.status === 429) {
        errorMessage = 'Limite de pedidos da API excedido (Rate limit). Tente novamente mais tarde.';
      }
      return new Response(
        JSON.stringify({
          error: errorMessage,
          status: apiRes.status,
          results: 0,
          response: [],
        }),
        {
          status: apiRes.status >= 500 ? 502 : apiRes.status,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const data = await apiRes.json();

    // Check for API-level errors in payload (rate limit, token issues, etc.)
    if (data && data.errors) {
      const hasErrors = Array.isArray(data.errors)
        ? data.errors.length > 0
        : Object.keys(data.errors).length > 0;

      if (hasErrors) {
        let errDesc = 'Erro retornado pela API desportiva.';
        if (typeof data.errors === 'object' && !Array.isArray(data.errors)) {
          if (data.errors.token) {
            errDesc = 'Chave da API inválida ou não autorizada no serviço desportivo.';
          } else if (data.errors.rateLimit) {
            errDesc = `Limite de frequência atingido: ${data.errors.rateLimit}`;
          } else if (data.errors.requests) {
            errDesc = `Limite de pedidos diários atingido: ${data.errors.requests}`;
          } else {
            errDesc = Object.values(data.errors).join('; ');
          }
        } else if (Array.isArray(data.errors)) {
          errDesc = data.errors.join('; ');
        }

        return new Response(
          JSON.stringify({
            error: errDesc,
            errors: data.errors,
            results: 0,
            response: [],
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
    }

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=15',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'Falha de comunicação com o serviço API-Sports.',
        details: err instanceof Error ? err.message : 'Erro desconhecido',
        results: 0,
        response: [],
      }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};
