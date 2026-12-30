export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(cleanExpired(env));
  }
};

async function cleanExpired(env) {
  const now = Date.now();
  const rows = await env.DB.prepare(
    "SELECT id, photo_key, original_photo_key FROM resumes WHERE expires_at <= ? LIMIT 500"
  ).bind(now).all();

  for (const row of rows.results || []) {
    if (row.photo_key) await env.PHOTOS.delete(row.photo_key);
    if (row.original_photo_key) await env.PHOTOS.delete(row.original_photo_key);
    await env.DB.prepare("DELETE FROM resumes WHERE id = ? AND expires_at <= ?")
      .bind(row.id, now).run();
  }
}
