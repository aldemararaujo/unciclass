# Histórico de versões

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
