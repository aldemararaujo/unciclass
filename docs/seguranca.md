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
