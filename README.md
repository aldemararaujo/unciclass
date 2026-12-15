# UnciClass v1.0.0

Projeto piloto experimental para apresentações interativas na disciplina Pesquisa em Ciências da Saúde, UNCISAL. Responsável pelo piloto: Aldemar Araujo Castro.

**Acesso:** https://bit.ly/unciclass (endereço completo: https://unciclass.aldemararaujocastro.workers.dev)

O rodapé apresenta Desenvolvimento: Aldemar Araujo, versão publicada e data da última implantação (horário de Brasília). Na prévia estática, a data é a da versão.

**Histórico público:** [Histórico das versões](https://unciclass.aldemararaujocastro.workers.dev/historico.html). Os arquivos `CHANGELOG.md` e `docs/roadmap.md` são as fontes do histórico e do planejamento. Após alterar uma versão ou uma etapa do roteiro, execute `npm run history` para regenerar o HTML; os testes exigem que a página publicada e os registros estejam em sincronia.

## Ativação do acesso docente (obrigatória)
No Cloudflare Workers & Pages, selecione exclusivamente o Worker `unciclass` > Settings > Variables and Secrets. Adicione a variável do tipo **Secret** com nome `TEACHER_ACCESS_KEY` e valor aleatório de alta entropia, com 32 a 256 caracteres, gerado em gerenciador de senhas. Não envie o valor por chat, GitHub, arquivo de projeto ou URL. Faça Deploy da configuração. Sem o segredo, o sistema não permite criar ou controlar salas. A autenticação é de um professor piloto, não institucional. A chave pode ser rotacionada para invalidar sessões.

## Piloto controlado v1.0.0
- [Roteiro da aula de 20 minutos](https://unciclass.aldemararaujocastro.workers.dev/piloto.html), três slides em texto, cinco modelos de atividade e checklist local.
- No painel docente, escolha Preencher aula piloto, abra a sala e carregue um modelo por vez na página indicada; revise e crie manualmente.
- [Protocolo e ficha de resultados](docs/piloto-v1.0.0.md): iniciar com 5 a 10 voluntários e avançar apenas após aprovação. A validação física, o consumo real e a governança estão pendentes.

## Sala de teste
1. Abra Professor, entre com a chave e informe um título e uma descrição fictícios. Escolha a demonstração ou um PDF importado. Clique em Abrir sala.
2. Compartilhe o QR Code, código de oito caracteres ou link com participantes fictícios. Abra o projetor em outra aba ou dispositivo.
3. A lista de salas permite retomar uma aula em outro navegador autenticado. A sala selecionada mostra conexões de estudante e sessões de ingresso, que não equivalem a pessoas identificadas.
4. Os slides acompanham os comandos docentes. No slide 2, abra a votação e encerre para mostrar as contagens agregadas.
5. Encerre a sala para eliminar seu estado e respostas da aplicação. Salas expiram em três horas; limite de cinco salas ativas, 80 sessões de estudante e 100 conexões por sala, 40 criações por hora.

As sessões docentes expiram em oito horas e são revogadas no logout. O código é somente de ingresso. Não há controle nominal de frequência ou avaliação formal. Não use dados reais de estudantes. Voto único é por sessão, não por identidade. As contagens ao vivo dependem da detecção de encerramento da conexão WebSocket.

## Biblioteca PDF (experimental)
- Use o botão Importar PDF de exemplo (3 páginas), disponível no painel docente, ou importe somente PDF fictício, não protegido por senha, até 10 MB e 20 páginas. O navegador converte para JPEG; o PDF original e seus metadados não são enviados. As imagens podem conter informação sensível visível, por isso não use material restrito.
- Até três apresentações, 4 MB de imagens por apresentação e 220 kB por página, com expiração em 24 horas. Qualquer pessoa com o código de uma sala ativa pode visualizar as páginas. Não é um repositório acadêmico permanente nem oferece controle institucional.
- PDF.js empacotado localmente, sem CDN; processamento no navegador. As páginas rasterizadas não preservam texto selecionável, links, animações ou recursos interativos.
- O quiz demonstrativo permanece apenas nas salas de exemplo.

## Atividades interativas
- Crie até dez atividades por sala, vinculadas à página atual. Abra uma de cada vez; resultados de alternativas são exibidos após encerramento.
- Múltipla escolha e verdadeiro ou falso permitem explicação e feedback imediato ou posterior. Enquetes não têm gabarito.
- Nuvem de palavras e respostas abertas requerem seleção docente explícita (até vinte respostas selecionadas por atividade); não publique dados pessoais. A nuvem representa apenas as respostas aprovadas.
- Uma resposta por sessão anônima, não por pessoa. Não equivale a avaliação formal ou controle de frequência.

## Frequência experimental
- Abra até cinco chamadas de 1 a 5 minutos por sala. Uma fica aberta por vez; encerre manualmente ou aguarde o prazo do servidor. A confirmação exige sessão anônima e ingresso na sala.
- Uma confirmação por sessão por chamada, idempotente; depois de reconectar, a sessão recupera seu próprio registro. O painel docente autenticado mostra totais e distribuição das chamadas encerradas. Não há nomes, matrículas, localização ou identificadores individuais no painel.
- Não equivale a frequência acadêmica: uma pessoa pode abrir várias sessões, compartilhar o código ou confirmar remotamente; ingressos tardios aparecem na distribuição sem serem classificados como faltosos. Os dados são temporários e apagados ao encerrar ou expirar a sala. Use apenas testes fictícios até aprovar critérios de presença e governança.

## Segurança e acessibilidade
- Bloquear novos ingressos impede novas sessões anônimas, mas não impede reconexão, observação pública de uma sala cujo código seja conhecido, ou acesso ao PDF fictício. O código não comprova identidade.
- Limites: 80 sessões, 100 conexões simultâneas, 10 observadores e duas conexões por sessão. Use somente dados fictícios. Não compartilhe o código fora do grupo.
- Link de salto, foco visível, alvos de toque e controles de página estáveis. O PDF rasterizado não tem equivalência textual completa; ofereça material acessível separado. Não há certificação WCAG.
- Execute `npm run test:load` para testar a lógica com 80 sessões em memória; veja o protocolo e limites em `docs/validacao-v0.9.0.md`.

## Relatórios e exportação
- No painel docente de uma sala ativa, clique em Gerar / atualizar relatório. O relatório é um retrato da sala em um único instante. Feche as atividades e chamadas antes de gerar a versão final.
- Visualize resultados agregados, contagens por alternativa e acertos entre respostas válidas, além das chamadas e distribuição de confirmações. Atividades em andamento exibem apenas o total de respostas; enquetes não têm gabarito. Não exportamos textos de estudantes, mesmo quando aprovados, nem identificadores de sessão.
- Baixe CSV (UTF-8, separador ponto e vírgula, proteção de células contra fórmulas) ou use Imprimir / salvar PDF pelo navegador. O relatório inclui títulos e enunciados docentes, que devem conter apenas dados fictícios.
- Não há arquivo histórico no servidor. Exporte antes de encerrar ou expirar a sala; a cópia baixada permanece sob a responsabilidade de quem a guarda.

## Sincronização e conexão instável
- A indicação verde exige estado válido da sala. A conexão é verificada a cada 20 segundos na aba visível; o tempo de ida e volta informa a latência aproximada do WebSocket, não a latência de exibição de uma página.
- Durante perda de internet, a última página carregada permanece visível e controles ficam indisponíveis. Quando a conexão volta, o cliente consulta o estado da sala, restaura a sessão e tenta reabrir WebSocket.
- Reconexões aguardam progressivamente até 30 segundos, com aleatoriedade; não são enviados pings durante ausência de internet. A resposta automática ping/pong não ativa o objeto hibernado.
- A recuperação autenticada pelo token anônimo não cria outra sessão e recupera a resposta já registrada. Comandos de professor não são reenviados automaticamente.
- O modo por consulta é mais lento do que a transmissão em tempo real. A operação regular exige testes sob condições físicas de rede e turma completa.

## Desenvolvimento

Node.js 22 ou superior.
```sh
npm test
npm run preview  # demonstração estática, sem salas
npm install
npm run vendor:pdf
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
