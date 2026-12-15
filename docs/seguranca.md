# Segurança, privacidade e governança

Na v0.1, nenhum dado de estudante é solicitado ou enviado ao servidor. Não há login, sala real, upload ou armazenamento. O quiz é exclusivamente local. A plataforma Cloudflare pode produzir logs técnicos próprios, conforme configurações da conta; reavaliar antes do piloto real.

Para uso real:
1. Aprovar controlador, operadores, finalidade, base legal, transparência e retenção com a instância da UNCISAL responsável pelo tema.
2. Limitar identificação a dados necessários; evitar dados sensíveis e dados clínicos.
3. Autenticação do professor e segregação do acesso de aluno e projetor, validada no servidor.
4. Códigos temporários com proteção contra tentativa repetida; tokens de sessão imprevisíveis, revogação e expiração.
5. TLS, cabeçalhos de segurança, limites de requisição e mensagens; sanitização e validação de arquivos e entradas.
6. Não divulgar respostas individualizadas no projetor. Frequência não equivale automaticamente a aprendizagem.
7. Definir retenção, exportação, exclusão, backups, tratamento de direitos e incidentes.
8. Revisar análise institucional se os dados forem utilizados em pesquisa, especialmente antes de coleta destinada a produção científica.
9. Limitar o conteúdo público do repositório ao código e à documentação revisados. Manter os dados de aula, credenciais e arquivos restritos fora do Git e de public/.
10. Avaliar acessibilidade e alternativas de participação para estudantes sem dispositivo ou internet.

Não constitui parecer jurídico de adequação. Os requisitos acima precisam ser validados antes do uso real.

## Salvaguardas v0.2.0
Piloto apenas fictício: códigos aleatórios temporários; 256 bits de aleatoriedade nas chaves de controle e ingresso; apenas hashes no estado do servidor; nenhuma chave na URL; validação de origem, de método e de mensagens; contagem agregada após fechamento do quiz; máximo de 80 sessões; limite global de criação e de conexões por sala; exclusão lógica após encerramento ou expiração em três horas. A criação de salas é pública nesta demonstração; não há autenticação docente institucional nem proteção completa contra abuso ou múltiplas sessões por pessoa. Tokens de sessão são pseudônimos técnicos, não prova de anonimato absoluto. Excluir o estado não implica exclusão imediata de logs ou backups do provedor. Antes de uma aula real, revisar governança, autenticação, limites, retenção e testes de carga/segurança. Não usar para frequência ou nota.

## Salvaguardas v0.3.0
- Chave docente aleatória de 32 a 256 caracteres, configurada exclusivamente como secret do Worker; sem valor padrão. Comparação de hashes, limite de 30 tentativas em cinco minutos e acesso fechado quando não configurado. O limite global pode bloquear temporariamente o professor em caso de abuso.
- Sessão de oito horas com cookie Secure, HttpOnly, SameSite=Strict; hashes da sessão no Durable Object, revogação no logout e invalidação ao rotacionar a chave. Controle docente validado no servidor em cada comando.
- Painel único do professor piloto, sem cadastro de usuários ou autenticação institucional; nomes e identificadores de alunos continuam proibidos.
- Título e descrição são públicos para quem possui o código da aula; nunca inserir informação restrita.
- A conexão WebSocket de estudante usa o token de sessão em subprotocolo, não na URL. Conta sessões distintas conectadas, não pessoas. Quedas de rede podem demorar a ser detectadas.
- QR Code gerado no navegador; não utiliza serviços externos. O código de ingresso não autoriza controle.
- Requer configuração de secret, teste real de autenticação, validação de QR em câmera física, dispositivos e rede antes do uso com turma.
