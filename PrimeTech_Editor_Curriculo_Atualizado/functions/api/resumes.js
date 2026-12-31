const MAX_BYTES = 4 * 1024 * 1024;
const TTL_MS = 48 * 60 * 60 * 1000;
const ID_RE = /^[a-f0-9]{32}$/;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

async function authorized(request, env) {
  const expected = String(env.PRIME_TECH_ADMIN_PASSWORD || "");
  const supplied = String(request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
    crypto.subtle.digest("SHA-256", encoder.encode(supplied))
  ]);
  const aa = new Uint8Array(a), bb = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i] ^ bb[i];
  return diff === 0 && expected === supplied;
}

async function readBody(request) {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BYTES) {
    throw Object.assign(new Error("Currículo muito grande. Reduza o tamanho da fotografia."), { status: 413 });
  }
  return JSON.parse(raw);
}

async function removeRecord(env, id) {
  await env.DB.prepare("DELETE FROM resumes WHERE id = ?").bind(id).run();
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  try {
    if (request.method === "POST" && url.searchParams.get("action") === "auth") {
      const body = await request.json();
      const supplied = new Request(request.url, { headers: { Authorization: "Bearer " + String(body?.password || "") } });
      if (!await authorized(supplied, env)) return json({ error: "Senha administrativa incorreta ou não configurada." }, 401);
      return json({ authorized: true });
    }

    if (request.method === "POST") {
      const body = await readBody(request);
      if (!body?.data || typeof body.data !== "object") return json({ error: "Dados do currículo ausentes." }, 400);
      const data = { ...body.data };
      if (data.photo && (typeof data.photo !== "string" || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data.photo))) {
        return json({ error: "A fotografia deve ser JPG, PNG ou WebP." }, 400);
      }
      const id = crypto.randomUUID().replace(/-/g, "");
      const now = Date.now();
      await env.DB.prepare(
        "INSERT INTO resumes (id, payload, created_at, expires_at, revision) VALUES (?, ?, ?, ?, 1)"
      ).bind(id, JSON.stringify(data), now, now + TTL_MS).run();
      return json({ id, expiresAt: now + TTL_MS }, 201);
    }

    const id = url.searchParams.get("id") || "";
    if (!ID_RE.test(id)) return json({ error: "Link inválido." }, 400);
    const row = await env.DB.prepare(
      "SELECT id, payload, original_payload, expires_at, revision FROM resumes WHERE id = ?"
    ).bind(id).first();
    if (!row) return json({ error: "Currículo não encontrado ou já excluído." }, 404);

    if (Date.now() >= row.expires_at) {
      await removeRecord(env, id);
      return json({ error: "Este link expirou após 48 horas. Peça ao cliente para enviar novamente." }, 410);
    }

    if (request.method === "GET") {
      if (!await authorized(request, env)) return json({ error: "Acesso administrativo não autorizado." }, 401);
      return json({ data: JSON.parse(row.payload), expiresAt: row.expires_at });
    }

    if (request.method === "PUT" || request.method === "DELETE") {
      if (!await authorized(request, env)) return json({ error: "Acesso administrativo não autorizado." }, 401);
      if (request.method === "DELETE") {
        await removeRecord(env, id);
        return json({ deleted: true });
      }
      const body = await readBody(request);
      if (!body?.data || typeof body.data !== "object") return json({ error: "Dados do currículo ausentes." }, 400);
      const data = { ...body.data };
      if (data.photo && (typeof data.photo !== "string" || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data.photo))) {
        return json({ error: "A fotografia deve ser JPG, PNG ou WebP." }, 400);
      }
      const now = Date.now();
      await env.DB.prepare(
        "UPDATE resumes SET original_payload = COALESCE(original_payload, payload), payload = ?, updated_at = ?, revision = revision + 1 WHERE id = ?"
      ).bind(JSON.stringify(data), now, id).run();
      return json({ saved: true, revision: row.revision + 1, updatedAt: now });
    }

    return json({ error: "Método não permitido." }, 405);
  } catch (error) {
    console.error("Erro no serviço de currículos:", error);
    return json({ error: error.status === 413 ? error.message : "Não foi possível processar o currículo agora. Tente novamente." }, error.status || 500);
  }
}
