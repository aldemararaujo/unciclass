# UnciClass v0.2.4

Projeto piloto experimental para apresentações interativas na disciplina Pesquisa em Ciências da Saúde, UNCISAL. Responsável pelo piloto: Aldemar Araujo Castro.

**Acesso:** https://bit.ly/unciclass (endereço completo: https://unciclass.aldemararaujocastro.workers.dev)

O rodapé apresenta Desenvolvimento: Aldemar Araujo, versão publicada e data da última implantação (horário de Brasília). Na prévia estática, a data é a da versão.

**Histórico público:** [Histórico das versões](https://unciclass.aldemararaujocastro.workers.dev/historico.html). Os arquivos `CHANGELOG.md` e `docs/roadmap.md` são as fontes do histórico e do planejamento. Após alterar uma versão ou uma etapa do roteiro, execute `npm run history` para regenerar o HTML; os testes exigem que a página publicada e os registros estejam em sincronia.

## Sala de teste
1. No painel Professor, clique em Criar sala de teste.
2. Compartilhe o código de oito caracteres ou o link com participantes fictícios. Abra o projetor em outra aba/dispositivo.
3. Os slides acompanham os comandos do criador. No slide 2, abra a votação e depois encerre para mostrar as contagens agregadas.
4. Encerre a sala para excluir a sessão e respostas da aplicação. A sala expira automaticamente após três horas. A capacidade é de 80 sessões de estudante e 100 conexões simultâneas; o limite global é 40 criações por hora.

O código é de ingresso; somente a chave aleatória do criador, guardada no armazenamento da sessão do navegador, permite comandos administrativos. Fechar a aba que contém a chave pode impedir o controle. Não existe autenticação institucional, controle nominal de participantes, presença ou avaliação formal. Não use dados reais de estudantes. Uma pessoa pode entrar novamente em outra sessão, portanto o voto único é por sessão, não por identidade.

## Desenvolvimento

Node.js 22 ou superior.
```sh
npm test
npm run preview  # demonstração estática, sem salas
npm install
npm run dev      # emulador Wrangler com Durable Objects
```

## Implantação

GitHub Actions inicia após alterações em `main` e executa os testes antes de publicar via Wrangler. O ambiente `production` é limitado a `main`; os segredos de implantação não ficam no código. Não exponha credenciais. A configuração adiciona somente a classe Room com SQLite, compatível com Workers Free, sem D1 ou R2 e sem alteração de plano. Consulte os limites oficiais: https://developers.cloudflare.com/durable-objects/platform/pricing/ e https://developers.cloudflare.com/durable-objects/platform/limits/.

## Documentação

- [Especificação funcional](docs/especificacao.md)
- [Arquitetura](docs/arquitetura.md)
- [Infraestrutura](docs/infraestrutura.md)
- [Segurança](docs/seguranca.md)
- [Roteiro](docs/roadmap.md)
- [Validação](docs/validacao.md)
- [Histórico](CHANGELOG.md)

O repositório é público e não possui licença de distribuição escolhida. Não publique conteúdo restrito, dados pessoais ou credenciais. Identidade visual experimental e não constitui aprovação institucional.
