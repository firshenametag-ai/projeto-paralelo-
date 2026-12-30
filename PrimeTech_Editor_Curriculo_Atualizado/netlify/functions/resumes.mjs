import { getStore } from "@netlify/blobs";
import { randomBytes, timingSafeEqual } from "node:crypto";

const store = getStore("primetech-curriculos");
const MAX_BYTES = 4 * 1024 * 1024;
const DAY = 24 * 60 * 60 * 1000;

export default async (request, context) => {
  try {
    const url = new URL(request.url);
    const configuredPassword = process.env.PRIME_TECH_ADMIN_PASSWORD || "";

    if (request.method === "POST" && url.searchParams.get("action") === "auth") {
      if (!configuredPassword) return context.json({ error: "A senha administrativa ainda não foi configurada no Netlify." }, { status: 503 });
      const body = await request.json();
      const supplied = String(body?.password || "");
      const expectedBuffer = Buffer.from(configuredPassword);
      const suppliedBuffer = Buffer.from(supplied);
      const valid = expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
      if (!valid) return context.json({ error: "Senha administrativa incorreta." }, { status: 401 });
      return context.json({ authorized: true });
    }

    if (request.method === "POST") {
      const raw = await request.text();
      if (raw.length > MAX_BYTES) return context.json({ error: "Currículo muito grande. Reduza o tamanho da fotografia e tente novamente." }, { status: 413 });
      const body = JSON.parse(raw);
      if (!body?.data || typeof body.data !== "object") return context.json({ error: "Dados do currículo ausentes." }, { status: 400 });
      const id = randomBytes(24).toString("hex");
      const record = { data: body.data, createdAt: Date.now(), expiresAt: Date.now() + 7 * DAY, revision: 1 };
      await store.setJSON(id, record);
      return context.json({ id, expiresAt: record.expiresAt }, { status: 201 });
    }

    if (request.method === "GET") {
      const id = url.searchParams.get("id") || "";
      if (!/^[a-f0-9]{48}$/.test(id)) return context.json({ error: "Link inválido." }, { status: 400 });
      const record = await store.get(id, { type: "json" });
      if (!record) return context.json({ error: "Currículo não encontrado." }, { status: 404 });
      if (Date.now() > record.expiresAt) {
        await store.delete(id);
        return context.json({ error: "Este link expirou. Peça ao cliente para enviar novamente." }, { status: 410 });
      }
      return context.json({ data: record.data, expiresAt: record.expiresAt });
    }

    if (request.method === "PUT") {
      if (!configuredPassword) return context.json({ error: "A senha administrativa ainda não foi configurada no Netlify." }, { status: 503 });
      const supplied = String(request.headers.get("authorization") || "").replace(/^Bearer\\s+/i, "");
      const expectedBuffer = Buffer.from(configuredPassword);
      const suppliedBuffer = Buffer.from(supplied);
      const valid = expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
      if (!valid) return context.json({ error: "Acesso administrativo não autorizado." }, { status: 401 });

      const id = url.searchParams.get("id") || "";
      if (!/^[a-f0-9]{48}$/.test(id)) return context.json({ error: "Link inválido." }, { status: 400 });
      const record = await store.get(id, { type: "json" });
      if (!record) return context.json({ error: "Currículo não encontrado." }, { status: 404 });
      if (Date.now() > record.expiresAt) {
        await store.delete(id);
        return context.json({ error: "Este link expirou." }, { status: 410 });
      }
      const raw = await request.text();
      if (raw.length > MAX_BYTES) return context.json({ error: "Currículo muito grande." }, { status: 413 });
      const body = JSON.parse(raw);
      if (!body?.data || typeof body.data !== "object") return context.json({ error: "Dados do currículo ausentes." }, { status: 400 });

      // Guarda a primeira versão recebida pelo cliente; novas correções não a sobrescrevem.
      if (!record.originalData) record.originalData = record.data;
      record.data = body.data;
      record.updatedAt = Date.now();
      record.revision = (record.revision || 1) + 1;
      await store.setJSON(id, record);
      return context.json({ saved: true, revision: record.revision, updatedAt: record.updatedAt });
    }

    return context.json({ error: "Método não permitido." }, { status: 405 });
  } catch (error) {
    console.error("Erro no serviço de currículos:", error);
    return context.json({ error: "Não foi possível processar o currículo agora. Tente novamente." }, { status: 500 });
  }
};
