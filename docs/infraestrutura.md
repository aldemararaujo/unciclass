# Etapa 02 | Infraestrutura

## Provisionamento pretendido
- GitHub: aldemararaujo/unciclass, público, branch main.
- Cloudflare Workers: nome unciclass, acesso HTTPS via endereço realmente atribuído.
- Deploy: GitHub Actions com Wrangler, ambiente production restrito à branch main.
- Ambiente de desenvolvimento: Node 22+, Wrangler 4, comandos de teste e prévia.
- Ambiente de produção inicial: demonstração pública sem dados pessoais, persistência nem autenticação. Aprovar uso de recursos adicionais antes de habilitar opções pagas.
- Não criar automaticamente D1, R2 ou Durable Objects antes da etapa que os exige.

## Checklist
- [x] Estrutura local do projeto.
- [x] Configuração Wrangler com assets e rota de saúde.
- [x] Testes Node e prévia HTTP local.
- [x] Criar ou confirmar acesso ao repositório público. Repositório criado em 15/12/2026, terça-feira; integração GitHub confirmou permissões de leitura e escrita.
- [x] Enviar o commit inicial e verificar a visibilidade pública no GitHub. Os 19 arquivos foram conferidos individualmente na branch main.
- [x] Conectar Cloudflare via token de implantação com escopo autorizado e segredo criptografado no GitHub Actions.
- [x] Executar primeiro deploy.
- [x] Verificar URL HTTPS, resposta de health e interface da v0.1.0. Cabeçalhos devem ser revistos na validação ampliada.
- [x] Conferir execução 1 e plano Workers Free.
- [x] URL https://unciclass.aldemararaujocastro.workers.dev; commit 6b456e17177afac462e6cf7fb7351d878fa3fa38; execução 49535147051, sucesso em 29 segundos.

## Critério de aceite
Etapa 02 só será concluída quando o repositório remoto, integração e URL Cloudflare estiverem comprovadamente operacionais. O pacote local, sozinho, não satisfaz esse critério.

## Comandos
```sh
npm test
npm run preview
# ambiente autenticado do responsável:
npm install
npx wrangler login
npm run dev
npm run deploy
```

Não inserir senhas ou tokens nesta documentação. Não usar credenciais da conta em código cliente. Configurar secret bindings se necessário em versões futuras.

## Versão 0.2.0
A migração SQLite v1 provisiona apenas a classe Room no Worker existente. A implantação depende do token autorizado, que expira na quinta-feira, 14/01/2027. Nunca amplie permissões ou contrate plano pago automaticamente.

## Configuração v0.3.0
Não há novo serviço nem migração de classe Durable Object: os registros docentes usam uma instância separada da classe Room existente. Configure somente o secret TEACHER_ACCESS_KEY no Worker unciclass, sem versionar seu valor. Não alterar as credenciais de implantação, o plano ou outros Workers.
