const MAX_BYTES = 4 * 1024 * 1024;
const TTL_MS = 48 * 60 * 60 * 1000;
const ID_RE = /^[a-f0-9]{32}$/;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function decodePhoto(dataUrl) {
  if (!dataUrl) return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) throw new Error("A fotografia deve ser JPG, PNG ou WebP.");
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { bytes, contentType: match[1] };
}

function encodeBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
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

async function removeRecord(env, id, photoKey) {
  const row = await env.DB.prepare("SELECT original_photo_key FROM resumes WHERE id = ?").bind(id).first();
  if (photoKey) await env.PHOTOS.delete(photoKey);
  if (row?.original_photo_key) await env.PHOTOS.delete(row.original_photo_key);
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
      const raw = await request.text();
      if (raw.length > MAX_BYTES) return json({ error: "Currículo muito grande. Reduza o tamanho da fotografia." }, 413);
      const body = JSON.parse(raw);
      if (!body?.data || typeof body.data !== "object") return json({ error: "Dados do currículo ausentes." }, 400);
      const data = { ...body.data };
      const photo = decodePhoto(data.photo || "");
      delete data.photo;
      const id = crypto.randomUUID().replace(/-/g, "");
      const now = Date.now();
      const photoKey = photo ? `resume-photos/${id}` : null;
      if (photo) await env.PHOTOS.put(photoKey, photo.bytes, { httpMetadata: { contentType: photo.contentType } });
      await env.DB.prepare(
        "INSERT INTO resumes (id, payload, photo_key, created_at, expires_at, revision) VALUES (?, ?, ?, ?, ?, 1)"
      ).bind(id, JSON.stringify(data), photoKey, now, now + TTL_MS).run();
      return json({ id, expiresAt: now + TTL_MS }, 201);
    }

    const id = url.searchParams.get("id") || "";
    if (!ID_RE.test(id)) return json({ error: "Link inválido." }, 400);
    const row = await env.DB.prepare(
      "SELECT id, payload, photo_key, original_payload, original_photo_key, expires_at, revision FROM resumes WHERE id = ?"
    ).bind(id).first();
    if (!row) return json({ error: "Currículo não encontrado ou já excluído." }, 404);

    if (Date.now() >= row.expires_at) {
      await removeRecord(env, id, row.photo_key);
      return json({ error: "Este link expirou após 48 horas. Peça ao cliente para enviar novamente." }, 410);
    }

    if (request.method === "GET") {
      const data = JSON.parse(row.payload);
      if (row.photo_key) {
        const photo = await env.PHOTOS.get(row.photo_key);
        if (photo) {
          const bytes = new Uint8Array(await photo.arrayBuffer());
          data.photo = `data:${photo.httpMetadata?.contentType || "image/jpeg"};base64,${encodeBase64(bytes)}`;
        }
      }
      return json({ data, expiresAt: row.expires_at });
    }

    if (request.method === "PUT" || request.method === "DELETE") {
      if (!await authorized(request, env)) return json({ error: "Acesso administrativo não autorizado." }, 401);
      if (request.method === "DELETE") {
        await removeRecord(env, id, row.photo_key);
        return json({ deleted: true });
      }
      const raw = await request.text();
      if (raw.length > MAX_BYTES) return json({ error: "Currículo muito grande." }, 413);
      const body = JSON.parse(raw);
      if (!body?.data || typeof body.data !== "object") return json({ error: "Dados do currículo ausentes." }, 400);
      const data = { ...body.data };
      const photo = decodePhoto(data.photo || "");
      delete data.photo;
      let photoKey = row.photo_key;
      let originalPhotoKey = row.original_photo_key;
      if (row.original_payload == null && row.photo_key && !originalPhotoKey) {
        const originalPhoto = await env.PHOTOS.get(row.photo_key);
        if (originalPhoto) {
          originalPhotoKey = `resume-photos-original/${id}`;
          await env.PHOTOS.put(originalPhotoKey, originalPhoto.body, {
            httpMetadata: { contentType: originalPhoto.httpMetadata?.contentType || "image/jpeg" }
          });
        }
      }
      if (photo) {
        photoKey = photoKey || `resume-photos/${id}`;
        await env.PHOTOS.put(photoKey, photo.bytes, { httpMetadata: { contentType: photo.contentType } });
      } else if (photoKey) {
        await env.PHOTOS.delete(photoKey);
        photoKey = null;
      }
      const now = Date.now();
      await env.DB.prepare(
        "UPDATE resumes SET original_payload = COALESCE(original_payload, payload), original_photo_key = COALESCE(original_photo_key, ?), payload = ?, photo_key = ?, updated_at = ?, revision = revision + 1 WHERE id = ?"
      ).bind(originalPhotoKey, JSON.stringify(data), photoKey, now, id).run();
      return json({ saved: true, revision: row.revision + 1, updatedAt: now });
    }

    return json({ error: "Método não permitido." }, 405);
  } catch (error) {
    console.error("Erro no serviço de currículos:", error);
    return json({ error: "Não foi possível processar o currículo agora. Tente novamente." }, 500);
  }
}
