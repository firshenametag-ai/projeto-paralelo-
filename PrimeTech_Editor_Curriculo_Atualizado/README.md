# Prime Tech — Editor de Currículo com envio por link

## Como funciona
- O cliente preenche os campos e seleciona a foto dentro do próprio currículo.
- Ao clicar em **Enviar currículo para a Prime Tech**, o navegador envia os dados e a foto para uma Netlify Function.
- A função salva o currículo no Netlify Blobs e devolve um link exclusivo, aleatório e difícil de adivinhar.
- O WhatsApp abre diretamente a conversa oficial da Prime Tech (55 63 99276-4658), com o link na mensagem. O cliente confirma o envio.
- Ao abrir o link recebido, a loja vê o currículo preenchido e pode baixar o PDF.

## Publicação no Netlify
**Atenção: nesta versão não basta arrastar somente a pasta `site`.** A pasta `netlify` e o `package.json` precisam ser publicados junto com o projeto para as funções funcionarem.

1. Extraia o ZIP completo.
2. Publique a pasta raiz `PrimeTech_Editor_Curriculo_Atualizado` por meio de um repositório Git conectado ao Netlify, ou use um método de deploy que inclua a configuração, as funções e a instalação das dependências.
3. O Netlify deve detectar `netlify.toml`, instalar `@netlify/blobs` e publicar `site` junto com a função `resumes`.
4. Depois da publicação, abra o site e faça um teste real com dados fictícios e uma foto pequena. Envie o link para o WhatsApp da loja e abra-o em outro computador.

## Privacidade
- O link é um identificador secreto aleatório; qualquer pessoa que tenha o link poderá visualizar o currículo.
- Os dados e a fotografia ficam armazenados no Netlify Blobs. Não envie documentos sensíveis desnecessários.
- O link expira em 7 dias. O registro é apagado quando alguém tenta abrir um link já expirado; registros expirados que nunca forem acessados podem continuar armazenados.
- Para apagar os dados antes do prazo, será necessário acrescentar uma rotina administrativa de exclusão.
- O armazenamento e as funções estão sujeitos aos limites e às condições do plano Netlify da conta.

## Limitações
- O WhatsApp não confirma o envio automaticamente; o cliente precisa tocar em Enviar.
- A função aceita até aproximadamente 4 MB de corpo de requisição. A fotografia é redimensionada no navegador para ajudar a respeitar esse limite.
- A geração de PDF usa html2pdf.js por CDN e requer conexão com a internet.
- Antes de usar com clientes, valide o fluxo completo no site publicado.
