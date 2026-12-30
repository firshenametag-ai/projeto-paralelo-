# Configuração do Cloudflare — Prime Tech Currículos

## Arquitetura
- Cloudflare Pages publica somente a pasta `site/`.
- Pages Functions em `functions/api/resumes.js` fornecem a API no mesmo domínio.
- D1 guarda os campos do currículo; R2 guarda as fotografias.
- O Worker em `cloudflare-cleanup/` remove registros expirados e fotos a cada 15 minutos.
- Cada link expira em 48 horas. A loja também pode excluir manualmente após baixar o PDF.

## Recursos a criar no Cloudflare
1. D1 database: `primetech-curriculos`.
2. Executar `schema.sql` no banco D1.
3. R2 bucket: `primetech-curriculos-fotos`.
4. Pages project conectado ao repositório GitHub.
   - Root directory: `PrimeTech_Editor_Curriculo_Atualizado`
   - Build command: deixar vazio.
   - Build output directory: `site`
5. Configurar os bindings D1 (`DB`) e R2 (`PHOTOS`) nas configurações do Pages.
6. Configurar a variável secreta `PRIME_TECH_ADMIN_PASSWORD` no Pages.
7. Copiar o ID real do D1 para `wrangler.toml` e `cloudflare-cleanup/wrangler.toml`.
8. Deploy do Worker de limpeza usando Wrangler, vinculando o mesmo D1 e R2 e definindo o secret `PRIME_TECH_ADMIN_PASSWORD` no Pages.

## Segurança e privacidade
- Não colocar senhas, tokens ou IDs secretos no repositório.
- A senha administrativa deve ser definida como secret/variável protegida no painel Cloudflare.
- Testar com dados fictícios antes de receber currículos reais.
- A limpeza agendada é executada em lotes de até 500 currículos por ciclo.
- O link deixa de funcionar ao completar 48 horas, mesmo que a limpeza física esteja aguardando o próximo ciclo.
