# Prime Tech — Currículo Online

## Modelo e edição
- A prévia e o PDF usam uma única composição em proporção A4, desenhada em canvas.
- O conteúdo do modelo não é editável nem reorganizado pelo navegador.
- O cliente altera somente: foto, nome completo, cidade/UF, endereço completo, bairro, CEP, estado civil, data de nascimento, e-mail, escolaridade, cursos e experiência profissional.
- O telefone do modelo permanece como campo fixo genérico, pois não faz parte dos campos editáveis solicitados.
- A fotografia é recortada dentro do quadro original, sem deslocar os demais elementos.
- Textos extensos são limitados à área reservada no modelo; não aumentam a página nem empurram outras seções.

## Envio para a loja
1. O cliente preenche os campos e escolhe a fotografia.
2. Ao clicar em **Enviar currículo para a Prime Tech**, os dados são enviados para a função Netlify.
3. A função salva o currículo no Netlify Blobs e devolve um identificador aleatório.
4. O WhatsApp abre a conversa oficial da Prime Tech (55 63 99276-4658) com o link pronto para enviar.
5. A loja abre o link e baixa o PDF A4.

## Publicação no Netlify
- Base directory: `PrimeTech_Editor_Curriculo_Atualizado` (se o repositório contém a pasta do projeto na raiz).
- Publish directory: `site`.
- Functions directory: `netlify/functions`.
- Build command: deixar vazio.
- Manter `netlify.toml`, `package.json`, `site/` e `netlify/` juntos no deploy.

## Privacidade
- Qualquer pessoa que tenha o link secreto poderá visualizar aquele currículo.
- Os dados e a foto ficam armazenados no Netlify Blobs.
- O link expira em 7 dias; o registro é apagado quando alguém tenta abrir um link já expirado. Registros expirados nunca acessados podem continuar armazenados.
- O armazenamento e as funções estão sujeitos aos limites e às condições do plano Netlify.

## Observação importante
Antes de receber currículos reais, testar o formulário inicial vazio, enviar um currículo fictício com foto, abrir o link em outro aparelho e conferir o PDF. Não reutilizar currículos de demonstração com dados pessoais.
