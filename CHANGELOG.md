# Histórico de versões

## 1.0.0 | terça-feira, 15/12/2026
- Aula piloto demonstrativa de 20 minutos, com roteiro público e texto acessível dos três slides.
- Preenchimento assistido de título, descrição e cinco modelos de atividade; professor revisa e cria cada atividade.
- Checklist de teste presencial, plano de contingência, ficha agregada e critérios de avanço. Piloto disponibilizado, não aprovado presencialmente.
- Nenhuma alteração no tratamento de dados, infraestrutura ou plano; somente material fictício, sem identificação ou frequência oficial. 55 testes automatizados aprovados.

## 0.9.0 | terça-feira, 15/12/2026
- Pausa de novos ingressos sem impedir a retomada das sessões existentes, limites de observadores e conexões repetidas, validação de origem, tipo de conteúdo e cabeçalhos de proteção.
- Otimização da serialização de eventos e preservação dos controles de página; navegação por teclado, link de salto, foco visível e alvos de toque aprimorados.
- Teste de carga em memória com 80 sessões, 10 atividades e 5 chamadas, sem enviar tráfego de carga à produção. 52 testes automatizados aprovados. Validação física e capacidade real da rede ainda necessárias.

## 0.8.0 | terça-feira, 15/12/2026
- Painel de relatório atualizado sob demanda, com resultados agregados das atividades, acertos entre respostas e distribuição das confirmações de frequência experimental.
- Download CSV UTF-8 e impressão ou salvamento PDF pelo navegador. Proteção de células contra fórmulas na exportação.
- Acesso exclusivamente docente; sem identificadores, textos livres de estudantes ou armazenamento histórico. Exportação antes de encerrar a sala.
- 47 testes automatizados aprovados, incluindo consolidação de resultados, proteção de CSV, autorização e expiração.

## 0.7.0 | terça-feira, 15/12/2026
- Frequência experimental: até cinco chamadas temporárias por sala, duração entre um e cinco minutos, encerramento docente ou automático.
- Confirmação única por sessão anônima, recuperação após reconexão e resumo agregado restrito ao professor.
- Sem identificação nominal, classificação de faltas ou valor acadêmico oficial. Registros temporários apagados com a sala.
- 43 testes automatizados aprovados, incluindo recuperação, privacidade, limite de chamadas e expiração; validação em aparelhos físicos antes do piloto.

## 0.6.0 | terça-feira, 15/12/2026
- Cinco modalidades de atividades vinculadas às páginas: múltipla escolha, verdadeiro ou falso, enquete, nuvem de palavras e pergunta aberta.
- Até dez atividades por sala, uma resposta por sessão anônima, feedback individual configurável e resultados coletivos ao encerrar.
- Revisão docente obrigatória para publicação de até vinte respostas de texto; somente respostas selecionadas aparecem no projetor e para estudantes.
- Recuperação da resposta em reconexão; compatibilidade com PDF e quiz demonstrativo. 39 testes automatizados aprovados; teste em dispositivos físicos antes do piloto.

## 0.5.0 | terça-feira, 15/12/2026
- Confirmação de conexão mediante snapshot válido e verificação ativa por ping/pong automático, compatível com hibernação.
- Indicação de ausência de internet, reconexão, consulta alternativa, último contato e tempo de ida e volta.
- Recuperação da página e da resposta anônima registrada; espera progressiva com aleatoriedade, tempo limite e prevenção de operações duplicadas durante desconexão.
- 34 testes automatizados aprovados, incluindo perda de rede, recuperação, tempo limite e resposta anônima; testes físicos da v0.4.0 e v0.5.0 permanecem pendentes.

## 0.4.0 | terça-feira, 15/12/2026
- Importação direta do PDF de exemplo ou seleção de PDF fictício no navegador, sem transmissão do arquivo original; páginas convertidas em imagens JPEG.
- Biblioteca docente temporária de até três apresentações, com limite de 20 páginas, 10 MB no arquivo original e 4 MB de imagens por apresentação.
- Seleção da apresentação ao abrir a sala e sincronização de páginas entre professor, estudante e projetor; quiz demonstrativo preservado nas salas de exemplo.
- Imagens acessíveis pelo código da sala ativa; expiração automática em 24 horas. Sem R2, D1 ou contratação de serviço pago.
- 23 testes automatizados aprovados, incluindo PDF real, API, autorização, isolamento, limites e expiração. Importação e sincronização de páginas confirmadas em três abas do Chrome em produção; teste em aparelhos físicos distintos pendente.
- Proteção contra incompatibilidade temporária de HTML e JavaScript em cache após implantação.

## 0.3.0 | terça-feira, 15/12/2026
- Acesso docente experimental protegido por chave secreta do Worker e sessão revogável no servidor.
- Painel de gerenciamento de até cinco salas temporárias, com título, descrição, abertura, retomada e encerramento.
- Links e QR Code de ingresso gerados localmente, sem envio a terceiros.
- Contagem de sessões de estudante conectadas por WebSocket, distinta dos ingressos acumulados.
- Validação de autenticação, isolamento, expiração, limites e compatibilidade do QR Code; ativação da chave e testes em aparelhos físicos ainda necessários.

## 0.2.4 | terça-feira, 15/12/2026
- Roteiro de desenvolvimento integrado à página de histórico, com versões entregues, próxima etapa e metas planejadas.
- Detalhamento da v0.3.0, atividades interativas futuras, critérios de validação e diretrizes de implantação.

## 0.2.3 | terça-feira, 15/12/2026
- Endereço encurtado https://bit.ly/unciclass nos rodapés da página inicial e do histórico das versões, facilitando o acesso e compartilhamento.

## 0.2.2 | terça-feira, 15/12/2026
- Página pública de histórico das versões, acessível no rodapé do UnciClass.
- Histórico cronológico com datas e melhorias de cada publicação.
- Página gerada a partir do registro de alterações do repositório, com verificação automatizada de consistência.

## 0.2.1 | terça-feira, 15/12/2026
- Rodapé com autoria, versão e data da última publicação, atualizada pelos metadados do Worker.
- Registro da validação das salas em três abas independentes.

## 0.2.0 | terça-feira, 15/12/2026
- Salas temporárias com código de oito caracteres, chave de controle e ingresso anônimo.
- Sincronização via WebSocket hibernável e reconexão com snapshot.
- Votação de demonstração com resposta única por sessão, agregação após encerramento e remoção ao expirar.
- Durable Objects SQLite no plano gratuito, migração v1.
- Treze testes Node, incluindo autorização, isolamento, concorrência, limites e expiração.
- Sem login institucional, upload de PDF, frequência, relatórios ou dados pessoais.

## 0.1.0 | terça-feira, 15/12/2026
- Especificação inicial e arquitetura incremental.
- Implementação do portal experimental e três interfaces responsivas.
- Apresentação fictícia, controle de slides na mesma página e questão com feedback local.
- Worker com endpoint de saúde e configuração de assets.
- Testes unitários do servidor e do modelo de demonstração.
- Configuração inicial de cabeçalhos de segurança.
- Primeira publicação no Cloudflare Workers via GitHub Actions, com sete testes aprovados e verificação da interface e da API de saúde.
- Nesta versão, não havia autenticação real, salas multiusuário, transmissão em tempo real, upload ou persistência.
