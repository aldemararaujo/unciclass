# Etapa 02 | Infraestrutura

## Provisionamento pretendido
- GitHub: aldemararaujo/unciclass, público, branch main.
- Cloudflare Workers: nome unciclass, acesso HTTPS via endereço realmente atribuído.
- Deploy: integração Git nativa do Workers Builds.
- Ambiente de desenvolvimento: Node 22+, Wrangler 4, comandos de teste e prévia.
- Ambiente de produção inicial: demonstração pública sem dados pessoais, persistência nem autenticação. Aprovar uso de recursos adicionais antes de habilitar opções pagas.
- Não criar automaticamente D1, R2 ou Durable Objects antes da etapa que os exige.

## Checklist
- [x] Estrutura local do projeto.
- [x] Configuração Wrangler com assets e rota de saúde.
- [x] Testes Node e prévia HTTP local.
- [x] Criar ou confirmar acesso ao repositório público. Repositório criado em 15/12/2026, terça-feira; integração GitHub confirmou permissões de leitura e escrita.
- [x] Enviar o commit inicial e verificar a visibilidade pública no GitHub. Os 19 arquivos foram conferidos individualmente na branch main.
- [ ] Conectar Cloudflare ao repositório, somente com permissões necessárias.
- [ ] Executar primeiro deploy.
- [ ] Verificar URL HTTPS, 200 no health, UI e cabeçalhos.
- [ ] Conferir logs de build e custos.
- [ ] Registrar URL, commit e resultado da verificação.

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
