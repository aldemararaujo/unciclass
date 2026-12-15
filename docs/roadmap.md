# Roteiro de desenvolvimento

| Versão | Entregável | Situação |
|---|---|---|
| 0.1.0 | Infraestrutura, arquitetura e demonstração inicial | Concluída |
| 0.2.4 | Salas, sincronização, quiz, histórico e planejamento | Publicada |
| 0.3.0 | Gerenciamento de salas e acesso do professor | Próxima etapa |
| 0.4.0 | Importação de apresentações em PDF | Planejada |
| 0.5.0 | Aprimoramento da sincronização | Planejada |
| 0.6.0 | Atividades interativas | Planejada |
| 0.7.0 | Controle de frequência | Planejada |
| 0.8.0 | Relatórios e exportação de resultados | Planejada |
| 0.9.0 | Segurança, acessibilidade e testes de carga | Planejada |
| 1.0.0 | Implantação do piloto na disciplina | Planejada |

## Próxima versão: 0.3.0
- Autenticação do professor.
- Painel de gerenciamento das aulas.
- Criação de salas com título e descrição.
- QR Code para ingresso dos estudantes.
- Contador de participantes conectados.
- Indicador de conexão em tempo real.
- Controle de abertura e encerramento das aulas.
- Testes simultâneos em computadores e celulares.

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
- Professor, projetor e estudantes sincronizados em abas independentes: testado; validar em aparelhos físicos distintos.
- Quiz confirmado e resposta preservada ao reconectar: testado em navegador.
- Acesso docente, segurança, desempenho, governança e acessibilidade aprovados antes do piloto.
- Teste com a turma completa antes do uso acadêmico regular.

## Diretrizes de implantação
- Priorizar o gerenciamento das salas e o ingresso por QR Code na v0.3.0; depois, permitir a importação dos PDFs didáticos na v0.4.0.
- Manter o desenvolvimento no plano gratuito, sem contratação de serviços pagos sem autorização.
- Não coletar dados pessoais dos estudantes até a validação dos mecanismos de segurança e governança.
- As versões futuras são metas, sem datas de entrega pactuadas; a estimativa inicial de seis semanas depende da infraestrutura e da disponibilidade do responsável.
