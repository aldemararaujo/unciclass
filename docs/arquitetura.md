# Arquitetura e decisões

## Base inicial (v0.1.0)
Navegador -> Cloudflare Worker -> recursos estáticos (HTML/CSS/JavaScript)
                      -> GET /api/health

O Worker não trata dados pessoais. O frontend é desenvolvido sem framework e sem dependências externas em tempo de execução.

## Arquitetura alvo
- Worker: roteamento, autorização e validação de mensagens.
- Durable Object com armazenamento SQLite para cada sala: estado autoritativo e conexões WebSocket. O código de sala permite ingresso, não autoriza operações do professor.
- R2 privado: PDF e materiais, entregues somente após autorização, com limites e validação.
- D1: metadados, registros e relatórios entre salas após aprovação de política de dados. Evitar duplicar estado autoritativo sem reconciliação.
- Frontend: as três interfaces compartilham componentes acessíveis.
- GitHub Actions: integração restrita ao repositório e implantação automática da branch main.

## Modelo de dados proposto (não implementado)
- room: id interno aleatório, código de seis dígitos temporário, deck_id, status, slide_index, revision, created_at, expires_at.
- participant: id opaco por sessão, room_id, papel, ingresso e última presença; identificação real apenas se necessária.
- question: question_id, room_id, slide_index, tipo, opções, estado.
- response: question_id, participant_id, answer, submitted_at, idempotency_key; unicidade por pergunta e participante.
- deck: deck_id, owner_id, título, object_key, slide_count, size.
- events: id, room_id, event_type, revision, created_at; retenção limitada.

## Protocolo a definir na etapa 03
Comandos do professor autenticado, eventos versionados, snapshot inicial ao entrar e reconectar, rejeição de mensagens sem permissão, sequência monotônica por sala e confirmação por idempotency_key. Distinguir transporte público, acesso de participante e credenciais de administração.

## Implementação experimental v0.2.0
Um Durable Object SQLite por código aleatório de oito caracteres mantém a revisão autoritativa, slide, estado do quiz e respostas por chave opaca (hash). As mutações são serializadas; o WebSocket hibernável transmite somente snapshots públicos, sem tokens e sem respostas individualizadas. Um objeto separado limita a criação global. A reconexão consulta o snapshot e tenta restabelecer o socket com espera crescente. A chave de controle fica na sessão do navegador criador. Expiração de três horas, 80 sessões, limite de 100 conexões e exclusão lógica no encerramento/alarm. Não há autenticação institucional, identidade nominal, upload ou integração D1/R2.

## v0.3.0
O Worker valida a sessão docente antes de listar, criar ou controlar salas. O Durable Object nomeado teacher-dashboard-v1 mantém o índice temporário de salas e o hash das sessões docentes; cada Room permanece isolada e expira em três horas. O contador de estudantes conectados deriva de hashes distintos das sessões associadas a WebSockets hibernáveis. O QR Code é calculado localmente no navegador e contém apenas o endereço de ingresso. As sessões legadas da v0.2.4 não fazem parte do painel e expiram normalmente.

## v0.4.0
PDF.js local rasteriza até 20 páginas; biblioteca temporária em Durable Object SQLite separado, sem R2/D1. Três apresentações de até 4 MB, expiração 24 h por alarm; salas só selecionam material com mais de três horas de validade. Os snapshots contêm metadados e índice, não binários; imagens JPEG são entregues por código de sala ativo, sem cache persistente intencional.

## v0.5.0
WebSocket hibernável com resposta automática ping/pong e estado confirmado no primeiro snapshot. Cliente com timeout de handshake e HTTP, heartbeat, eventos de rede, backoff com jitter e recuperação por snapshot. O endpoint POST /resume exige o token anônimo já existente e devolve apenas a própria resposta. Comandos não são repetidos automaticamente; eventos e respostas de sala anterior são descartados por geração e revisão. A latência é local e não armazenada no servidor.

## v0.6.0
- Atividades e respostas no estado temporário do Durable Object. Controle e revisão autenticados; snapshots públicos não contêm gabarito aberto, tokens ou respostas livres não aprovadas.
- Respostas anônimas de uma sessão são recuperáveis apenas pelo token dessa sessão; publicação coletiva de texto exige seleção docente. Limites de 10 atividades e 20 respostas publicadas por atividade.

## v0.7.0
- Chamadas e confirmações temporárias no Durable Object de cada sala. Alarme no prazo mais próximo entre fechamento de chamada e expiração de sala; cada requisição também verifica o prazo do servidor.
- Estado público contém apenas metadados das chamadas. Confirmações próprias exigem token de sessão; contagens e distribuição exigem autenticação docente. Sem controles nominais nem persistência além da sala.

## v0.8.0
- Endpoint GET de relatório restrito à autenticação docente, calculado de um estado único do Durable Object e entregue sem cache. Não tem identificadores de sala ou estudante, textos de respostas abertas ou itens de nuvem.
- CSV gerado localmente com BOM UTF-8, delimitador ponto e vírgula e escape de fórmulas; impressão nativa do navegador. Não cria banco de relatórios persistentes.

## v0.9.0
- Pausa docente de novos ingressos por sala, mantendo retomada de sessões existentes. Limites de 100 conexões abertas, 10 observadores sem token de estudante e duas conexões por sessão de estudante. Metadados públicos permanecem acessíveis por código.
- JSON com tipo exato, proteção de origem cruzada, remoção de cookie na passagem do comando docente, política de recursos de mesma origem e serialização de uma única mensagem por broadcast.
- Veja `validacao-v0.9.0.md` para escopo, riscos residuais e teste de carga em memória.
