# UnciClass v0.1.0

Projeto piloto de apresentações interativas para a disciplina Pesquisa em Ciências da Saúde, UNCISAL. Responsável pelo piloto: Aldemar Araujo Castro.

**Situação:** especificação inicial consolidada e base técnica de demonstração executável. Não é ainda uma plataforma multiusuário. A identidade visual é própria e provisória, sem logotipo institucional. O repositório público foi criado em https://github.com/aldemararaujo/unciclass. Nenhum serviço Cloudflare foi provisionado ainda.

## Executar localmente

Requisitos: Node.js 22 ou superior. Não há dependências necessárias para a demonstração e os testes locais.

```sh
npm test
npm run preview
```

Abra http://127.0.0.1:8787. Explore as três interfaces. A navegação do professor se reflete nas outras telas da mesma página, mas não em outros dispositivos. As respostas não são persistidas.

## Publicar com Cloudflare Workers

1. Use o repositório público [aldemararaujo/unciclass](https://github.com/aldemararaujo/unciclass), branch `main`, com a estrutura desta versão.
2. Confirme que os arquivos estão na raiz do repositório e execute os testes.
3. No Dashboard Cloudflare, vá a Workers & Pages, Create application e conecte o repositório. Restrinja o acesso da integração ao repositório UnciClass.
4. Configure a raiz do projeto, branch main e comando de deploy `npx wrangler deploy`. Não é necessário um comando de build do frontend. A integração oficial Workers Builds inicia os deployments após alterações na branch de produção.
5. Verifique a URL real atribuída ao Worker e o endpoint `/api/health`. Não presuma um subdomínio antes da confirmação da plataforma.
6. Para configuração via CLI em ambiente próprio: `npm install`, `npx wrangler login`, `npm run dev` e `npm run deploy`. Não compartilhe tokens, senhas ou credenciais no chat, no código ou no repositório.

A alternativa recomendada é o painel da Cloudflare com integração Git nativa, evitando chaves de implantação em GitHub Actions nesta versão. Nenhum banco de dados, Durable Object ou bucket R2 é criado por essa configuração inicial.

Documentação oficial consultada:
- https://developers.cloudflare.com/workers/get-started/dashboard/
- https://developers.cloudflare.com/workers/wrangler/configuration/
- https://developers.cloudflare.com/workers/static-assets/binding/

## Documentação

- [Especificação funcional](docs/especificacao.md)
- [Arquitetura e decisões](docs/arquitetura.md)
- [Infraestrutura e implantação](docs/infraestrutura.md)
- [Segurança e privacidade](docs/seguranca.md)
- [Roteiro de evolução e aceite](docs/roadmap.md)
- [Validação](docs/validacao.md)
- [Histórico de versões](CHANGELOG.md)

## Estrutura

```text
unciclass/
  public/          HTML, CSS, JavaScript e cabeçalhos de segurança
  src/             Worker e rota de saúde
  scripts/         servidor local de demonstração
  tests/           testes Node sem dependências
  docs/            requisitos, arquitetura, implantação e aceite
  package.json     scripts e dependência Wrangler
  wrangler.jsonc   configuração inicial da Cloudflare
```

## Uso e licença

O código e a documentação do piloto foram preparados para publicação em repositório público. Nenhuma licença de distribuição foi escolhida. Mantenha credenciais, arquivos de aula restritos, respostas e dados pessoais dos estudantes fora do Git. A apresentação pública experimental contém apenas conteúdo educacional genérico e não representa aprovação institucional.
