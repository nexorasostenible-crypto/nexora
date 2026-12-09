export async function complete(request, options, timeoutMs = 20000) {
  const directKey = process.env.OPENAI_API_KEY;
  const gatewayToken = process.env.NEXORA_ENABLE_AI_GATEWAY === 'true' && process.env.VERCEL_ENV === 'preview'
    ? process.env.VERCEL_OIDC_TOKEN || request.headers.get('x-vercel-oidc-token')
    : undefined;
  const useGateway = !directKey && Boolean(gatewayToken);
  const apiKey = directKey || gatewayToken;
  if (!apiKey) return null;

  const endpoint = useGateway
    ? 'https://ai-gateway.vercel.sh/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      ...options,
      model: useGateway ? 'openai/gpt-4.1-mini' : process.env.OPENAI_MODEL || 'gpt-4.1-mini',
    }),
  });
  if (!response.ok) throw new Error('Provider unavailable');
  const body = await response.json();
  const content = body.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new Error('Invalid response');
  return content.trim();
}
