# Roteiro de desenvolvimento

| Versão | Entregável | Situação |
|---|---|---|
| 0.1.0 | Infraestrutura, arquitetura e demonstração inicial | Concluída |
| 0.2.4 | Salas, sincronização, quiz, histórico e planejamento | Publicada |
| 0.3.0 | Gerenciamento de salas e acesso do professor | Concluída |
| 0.4.0 | Importação de apresentações em PDF | Publicada |
| 0.5.0 | Aprimoramento da sincronização | Publicada |
| 0.6.0 | Atividades interativas | Publicada |
| 0.7.0 | Controle de frequência | Publicada |
| 0.8.0 | Relatórios e exportação de resultados | Publicada |
| 0.9.0 | Segurança, acessibilidade e testes de carga | Publicada |
| 1.0.0 | Disponibilização do piloto controlado na disciplina | Publicada |
| 1.0.1 | Validação presencial e ajustes do piloto | Próxima etapa |

## Próxima etapa: validação presencial (1.0.1)
- Executar primeiro com 5 a 10 voluntários e só depois com até 51 estudantes; medir rede, consumo e consistência em dispositivos físicos. A aprovação depende dos resultados observados.
- Definir governança antes de dados reais ou frequência oficial.

## Entrega 1.0.0
- Roteiro público, material em texto, preenchimento assistido de aula e cinco modelos de atividade, checklist e ficha agregada de validação.
- Versão disponibilizada para teste; piloto presencial não executado e autorização institucional não presumida.

## Entrega 0.9.0
- Pausa de novos ingressos, limites de conexões repetidas, proteção adicional das rotas e melhorias de teclado e toque.
- Teste de carga local simulado de 80 sessões; não é benchmark da Cloudflare nem certificação de segurança ou acessibilidade.

## Entrega 0.8.0
- Relatório docente sob demanda: retrato atômico de atividades, alternativas, acertos e frequência experimental.
- Exportação CSV e formato imprimível para salvar PDF. Sem identificadores de sessão ou textos de estudantes; não há persistência além da sala.

## Entrega 0.7.0
- Até cinco chamadas de 1 a 5 minutos por sala, com encerramento automático pelo servidor ou manual pelo professor.
- Confirmação única por sessão e recuperação após reconexão; totais agregados apenas no painel docente.
- Não comprova identidade ou presença física; definir governança antes de qualquer controle nominal ou uso acadêmico oficial.

## Entrega 0.6.0
- Atividades interativas: perguntas de múltipla escolha, verdadeiro ou falso e enquetes vinculadas à aula.
- Nuvens de palavras e perguntas abertas com revisão docente antes da projeção.
- Feedback individual configurável e resultados coletivos; até 10 atividades por sala, uma resposta por sessão anônima.

## Entrega 0.5.0
- Conexão confirmada somente após receber estado válido; ping/pong automático e indicação do último contato e tempo de ida e volta.
- Reconexão com espera progressiva aleatorizada e consulta de recuperação, respeitando a indisponibilidade de internet.
- Recuperação do slide atual e resposta registrada da sessão anônima, sem criar novos ingressos ao reconectar.
- Testes automatizados de falhas, reconexão e recuperação; validar fisicamente a v0.4.0 e v0.5.0 em conexão instável.

## Entrega 0.4.0
- Importação de PDF de exemplo, com validação de formato e limite de tamanho.
- Biblioteca docente e seleção da apresentação para a sala.
- Visualização sincronizada de páginas pelo professor, projetor e estudantes.
- Testes de armazenamento, privacidade e consumo do plano gratuito.

## Entrega 0.3.0
- Autenticação docente experimental, por chave configurada como secret no Worker.
- Painel de aulas, título e descrição, abertura, retomada e encerramento.
- QR Code para ingresso dos estudantes, sem serviço externo.
- Contador de sessões de estudante conectadas e indicador de conexão em tempo real.
- Chave docente ativada; fluxos em três abas validados e teste no celular concluído conforme relato do responsável.

## Como a aula funcionará
- O professor gerencia a aula e controla a apresentação.
- O servidor UnciClass mantém o estado da sala e sincroniza os dispositivos.
- O projetor exibe a apresentação coletiva.
- Os estudantes acompanham os slides e participam das interações em seus próprios dispositivos.

## Atividades interativas previstas
- Questões de múltipla escolha e verdadeiro ou falso.
- Enquetes e nuvens de palavras.
- Perguntas abertas e avaliação da compreensão.
- Feedback imediato e exibição de resultados coletivos.

## Critérios de validação
- Serviço demonstrativo publicado e API de saúde verificada: concluído.
- Professor, projetor e estudantes sincronizados em abas independentes: testado em três abas; teste no celular informado pelo responsável.
- Quiz confirmado e resposta preservada ao reconectar: testado em navegador.
- Acesso docente, segurança, desempenho, governança e acessibilidade aprovados antes do piloto.
- PDF de exemplo importado em produção e página 3 exibida nos três painéis em abas independentes do Chrome; validação em aparelhos físicos ainda pendente.
- Teste com a turma completa antes do uso acadêmico regular.

## Diretrizes de implantação
- Usar somente PDFs fictícios na v0.4.0; validar importação e sincronização em aparelhos físicos antes do uso regular.
- Manter o desenvolvimento no plano gratuito, sem contratação de serviços pagos sem autorização.
- Não coletar dados pessoais dos estudantes até a validação dos mecanismos de segurança e governança.
- As versões futuras são metas, sem datas de entrega pactuadas; a estimativa inicial de seis semanas depende da infraestrutura e da disponibilidade do responsável.
