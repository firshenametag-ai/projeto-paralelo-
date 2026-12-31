export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(cleanExpired(env));
  }
};

async function cleanExpired(env) {
  const now = Date.now();
  const rows = await env.DB.prepare(
    "SELECT id FROM resumes WHERE expires_at <= ? LIMIT 500"
  ).bind(now).all();

  for (const row of rows.results || []) {
    await env.DB.prepare("DELETE FROM resumes WHERE id = ? AND expires_at <= ?")
      .bind(row.id, now).run();
  }
}
