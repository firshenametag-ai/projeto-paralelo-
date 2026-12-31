# Configuração do Cloudflare — Prime Tech Currículos

## Arquitetura sem R2
- Cloudflare Pages publica somente a pasta `site/`.
- Pages Functions em `functions/api/resumes.js` fornecem a API no mesmo domínio.
- D1 guarda os campos do currículo e a fotografia em formato Data URL dentro do mesmo registro.
- Não é necessário ativar R2 nem criar bucket.
- O Worker em `cloudflare-cleanup/` remove registros expirados a cada 15 minutos.
- Cada link expira em 48 horas. A loja também pode excluir manualmente após baixar o PDF.

## Recursos a criar no Cloudflare
1. D1 database: `primetech-curriculos`.
2. Executar `schema.sql` no banco D1.
3. Pages project conectado ao repositório GitHub.
   - Root directory: `PrimeTech_Editor_Curriculo_Atualizado`
   - Build command: deixar vazio.
   - Build output directory: `site`
4. Configurar o binding D1 (`DB`) nas configurações do Pages.
5. Configurar a variável secreta `PRIME_TECH_ADMIN_PASSWORD` no Pages.
6. Copiar o ID real do D1 para `wrangler.toml` e `cloudflare-cleanup/wrangler.toml`.
7. Publicar o Worker de limpeza usando Wrangler, vinculando o mesmo D1 e definindo o secret `PRIME_TECH_ADMIN_PASSWORD` se necessário.

## Fotos e limites
- A fotografia é armazenada no próprio registro D1 junto aos dados do currículo, e é devolvida ao navegador para aparecer no modelo e no PDF.
- O backend limita o corpo de cada envio a 4 MiB. O tamanho real disponível também depende dos limites vigentes do D1 e do plano Cloudflare.
- A franquia gratuita tem limites de uso; excedê-los pode gerar cobrança conforme a tabela vigente. Não é possível garantir custo zero absoluto sem monitorar o consumo e as configurações da conta.

## Segurança e privacidade
- Não colocar senhas, tokens ou IDs secretos no repositório.
- A senha administrativa deve ser definida como secret/variável protegida no painel Cloudflare.
- Testar com dados fictícios antes de receber currículos reais.
- A limpeza agendada é executada em lotes de até 500 currículos por ciclo.
- O link deixa de funcionar ao completar 48 horas, mesmo que a limpeza física esteja aguardando o próximo ciclo.
