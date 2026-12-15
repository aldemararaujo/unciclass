# Arquitetura e decisões

## Base implementada
Navegador -> Cloudflare Worker -> recursos estáticos (HTML/CSS/JavaScript)
                      -> GET /api/health

O Worker não trata dados pessoais. O frontend é desenvolvido sem framework e sem dependências externas em tempo de execução.

## Arquitetura alvo
- Worker: roteamento, autorização e validação de mensagens.
- Durable Object com armazenamento SQLite para cada sala: estado autoritativo e conexões WebSocket. O código de sala permite ingresso, não autoriza operações do professor.
- R2 privado: PDF e materiais, entregues somente após autorização, com limites e validação.
- D1: metadados, registros e relatórios entre salas após aprovação de política de dados. Evitar duplicar estado autoritativo sem reconciliação.
- Frontend: as três interfaces compartilham componentes acessíveis.
- Cloudflare Workers Builds: integração restrita ao repositório e implantação automática da branch aprovada.

## Modelo de dados proposto (não implementado)
- room: id interno aleatório, código de seis dígitos temporário, deck_id, status, slide_index, revision, created_at, expires_at.
- participant: id opaco por sessão, room_id, papel, ingresso e última presença; identificação real apenas se necessária.
- question: question_id, room_id, slide_index, tipo, opções, estado.
- response: question_id, participant_id, answer, submitted_at, idempotency_key; unicidade por pergunta e participante.
- deck: deck_id, owner_id, título, object_key, slide_count, size.
- events: id, room_id, event_type, revision, created_at; retenção limitada.

## Protocolo a definir na etapa 03
Comandos do professor autenticado, eventos versionados, snapshot inicial ao entrar e reconectar, rejeição de mensagens sem permissão, sequência monotônica por sala e confirmação por idempotency_key. Distinguir transporte público, acesso de participante e credenciais de administração.
