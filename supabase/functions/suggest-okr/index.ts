// Edge function: suggest-okr

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const OKR_CATALOG = `
- growth: Growth Engine
    - growth-kr1: Cobertura tandem
    - growth-kr2: Competitividad
- fintech: Energy Fintech Machine
    - fintech-kr1: Optimizador de operaciones de compra/venta
    - fintech-kr2: Margen +2% sobre mercado
    - fintech-kr3: Mejora condiciones financieras
    - fintech-kr4: Gestión de riesgo
- generacion: Generación
    - generacion-kr1: Proyectos Gx
    - generacion-kr2: Renting
    - generacion-kr3: Comunidades
- ai: AI Native
    - ai-kr1: Adopción 100% herramientas
    - ai-kr2: Automatizaciones 80% tareas manuales
    - ai-kr3: Un proyecto por persona en nube BIA
`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { title, description } = await req.json();
    if (!title || typeof title !== "string") {
      return new Response(JSON.stringify({ error: "title is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "ANTHROPIC_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userPrompt = `You are aligning a task to company OKRs/KRs.

OKR catalog (use the exact ids):
${OKR_CATALOG}

Task title: ${title}
Task description: ${description ?? "(none)"}

Respond with ONLY valid JSON, no prose, in this shape:
{"okr_id":"<one of the okr ids>","kr_id":"<one of the kr ids belonging to that okr>","confidence":"low|medium|high","explanation":"<1-2 sentences explaining the alignment>"}`;

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 400,
        messages: [{ role: "user", content: userPrompt }],
      }),
    });

    if (!r.ok) {
      const t = await r.text();
      console.error("Anthropic error:", r.status, t);
      return new Response(JSON.stringify({ error: "Anthropic API error", detail: t }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await r.json();
    const text: string = payload?.content?.[0]?.text ?? "";
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) {
      return new Response(JSON.stringify({ error: "Could not parse model response", raw: text }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const parsed = JSON.parse(match[0]);

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("suggest-okr error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
