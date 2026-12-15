# Validação técnica da v0.9.0

Data: terça-feira, 15/12/2026. Escopo: ambiente piloto, dados fictícios.

## Resultado reproducível

`npm test`: 52 testes aprovados. `npm run test:load` executa o cenário de carga de forma isolada, sem fazer requisições à produção e sem usar a chave docente real.

| Indicador | Resultado em memória |
|---|---:|
| Sessões anônimas concorrentes | 80 |
| Conexões simuladas (80 estudantes e 2 observadores) | 82 |
| Atividades encerradas | 10 |
| Respostas registradas | 800 |
| Chamadas encerradas | 5 |
| Confirmações de chamadas | 400 |
| Retomadas de sessões | 80 |
| Requisições aos handlers | 1.418 |
| Entregas simuladas de mensagens | 101.926 |
| Erros inesperados | 0 |

O teste executa o Worker e a lógica real do Room, com armazenamento em memória, fila serializada e sockets simulados. Confere capacidade, idempotência, reconexão, distribuição de respostas, relatório final e remoção pós-encerramento. O simulador Wrangler/workerd local não iniciou devido ao erro de interfaces de rede do ambiente de execução. Esses números não são medida de latência, throughput, CPU, consumo da Cloudflare, nem prova de desempenho em rede física. A infraestrutura de produção não foi submetida a carga artificial.

## Segurança

| Controle | Verificação realizada |
|---|---|
| Acesso docente | Cookie Secure, HttpOnly, SameSite=Strict; autenticação de comandos, atividades, frequência e relatório; hashes e expiração de sessões |
| Ingressos | Bloqueio docente de novas sessões sem revogar as existentes; 80 sessões por sala |
| Conexões | 100 conexões abertas por sala, 10 observadores, duas por sessão de estudante |
| Requisições | Origem cruzada rejeitada, Content-Type JSON exato nas mensagens, tamanho limitado, cookie docente removido na passagem ao objeto da sala |
| Privacidade | Dados de sessão não publicados; textos livres revisados antes de projeção; exportação agregada sem texto dos estudantes; dados temporários |
| Navegador | CSP com form-action de mesma origem, política de recursos de mesma origem, ausência de cache nas APIs e proteção contra enquadramento |
| Exportação | CSV com proteção contra fórmulas e nenhuma identificação individual |

Riscos residuais: código de ingresso compartilhável; sessões anônimas não comprovam identidade nem presença física; terceiros que conheçam o código ainda poderão observar o material fictício; bloqueio global de tentativas de login pode temporariamente impedir acesso; ataque de negação de serviço ainda possível; autenticação não institucional. Não coletar dados reais. Não é auditoria externa nem teste de invasão completo.

## Acessibilidade

- Link de salto para conteúdo principal, foco visível para botões, links e campos, indicação de página atual, alvos de toque de 44 px nos controles principais e navegação responsiva.
- Testes estáticos verificam rótulos dos campos, idioma, foco, avisos e contraste mínimo de 4,5:1 para quatro pares da paleta principal. Controles de slides e salas reutilizam elementos para reduzir perda de foco em atualizações.
- Não equivale à certificação WCAG: é necessário testar leitores de tela e zoom, navegação completa por teclado, contraste de estados e aparelhos físicos. PDFs rasterizados não oferecem equivalência textual integral; fornecer material acessível em separado.

## Plano gratuito: estimativa, não medição

Referências oficiais consultadas em terça-feira, 15/12/2026:

- [Cloudflare Workers: limites](https://developers.cloudflare.com/workers/platform/limits/): 100.000 requisições/dia no Free; 10 ms de CPU por requisição HTTP de Worker.
- [Cloudflare Durable Objects: preços e limites](https://developers.cloudflare.com/durable-objects/platform/pricing/): 100.000 solicitações/dia; 100.000 linhas gravadas/dia, 5 milhões lidas/dia, 13.000 GB-s/dia e 5 GB armazenados no Free. São limites compartilhados da conta; excedê-los pode causar falhas. Mensagens WebSocket recebidas são contabilizadas com proporção 20:1 para cobrança; mensagens enviadas não são contabilizadas como requisições.

Exemplo máximo de uma sala: 80 sessões por 20 páginas implicam 1.600 downloads de página se todos visualizarem todas as páginas uma vez, além das 1.418 chamadas do cenário simulado, total aproximado de 3.018 chamadas HTTP/handshakes e de comandos no Worker (antes de reenvios, recargas, consultas extras e outros projetos). Cada download de página consulta dois objetos; a conexão WebSocket hibernável reduz atividade ociosa. Em três horas, 80 clientes com heartbeat a cada 20 segundos teriam cerca de 43.200 mensagens de aplicação, ou até 2.160 solicitações equivalentes na proporção 20:1, se contabilizadas. Não se pode inferir consumo efetivo de CPU, linhas, duração ou quotas com a simulação. O plano gratuito é uma restrição operacional, não uma garantia de capacidade. Conferir uso real no painel antes e durante o piloto. Não contratar serviços pagos.

## Critérios de liberação do piloto

1. Validar em celular, computador e projetor físicos na rede da instituição com dados fictícios.
2. Começar com 5 a 10 voluntários; depois turma completa de aproximadamente 51 estudantes ou até 80 sessões, em horário controlado. Não gerar carga sintética em produção sem planejamento e autorização.
3. Confirmar ingresso, bloqueio, recuperação de conexão, página atual, atividades, chamadas e exportação; registrar falhas e tempo percebido. Meta inicial: nenhum dado incorreto ou perdido, e 95% dos comandos confirmados em até 2 segundos em rede estável (meta, não resultado medido).
4. Confirmar leitor de tela, teclado, ampliação e alternativa textual de apresentação, além de verificar o PDF salvo e sua paginação.
5. Inspecionar métricas reais de Worker e Durable Objects e registrar consumo; interromper o piloto se houver erros ou aproximação dos limites.
6. Aprovar governança e processos institucionais antes de identificação nominal ou frequência oficial; a versão 1.0.0 é um piloto controlado, não autorização automática para usar dados pessoais.

