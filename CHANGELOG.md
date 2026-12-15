# Histórico de versões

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
- Implantação remota pendente; não inclui autenticação real, salas, transmissão, upload ou persistência.
