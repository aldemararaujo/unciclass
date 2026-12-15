# Registro de validação, versão 0.1.0

Data: terça-feira, 15/12/2026.

## Resultados
- `npm test`: 7 testes aprovados, 0 falhas (health, método, rotas desconhecidas, assets, limites de navegação, telas e feedback da pergunta).
- `node --check public/app.mjs`: aprovado.
- Prévia HTTP local: GET /, /styles.css, /app.mjs, /model.mjs e /api/health retornaram 200; /api/unknown retornou 404.
- Health retornou service UnciClass, version 0.1.0, status ok e mode demo.
- Teste visual em navegador real: não concluído. O Chromium disponível no ambiente não iniciou; a renderização, interações e responsividade precisam ser conferidas em navegador funcional.
- Publicação Cloudflare: não validada. Wrangler não foi instalado e a conta não foi autenticada no ambiente.
- Na preparação original do pacote, o repositório remoto ainda não estava confirmado. Nesta retomada, em 15/12/2026, terça-feira, o repositório público foi criado e as permissões de administração, leitura e escrita foram confirmadas. Os 7 testes Node foram executados novamente e aprovados. Os 19 arquivos do commit de publicação (`6e308c9eed1aeab6419a793c2ed04381b5c85e67`) foram lidos na branch main e comparados com os arquivos revisados, sem divergências.

## Aceite pendente após publicação
1. Abrir URL oficial atribuída pela Cloudflare e confirmar HTML, estilos e scripts.
2. Conferir `/api/health` via HTTPS.
3. Testar os quatro destinos de navegação, controle de slide e questionário local.
4. Conferir celular e desktop, contraste, zoom e foco por teclado.
5. Confirmar que os cabeçalhos definidos em public/_headers são servidos no deployment.
6. Registrar a URL e o hash do commit publicado.
7. Testar fallback ao perder conexão, quando os recursos síncronos forem implementados.

O servidor de prévia local não emula todos os cabeçalhos nem o comportamento de roteamento do Workers. O teste local não equivale a teste de implantação.

## Validação remota posterior

Terça-feira, 15/12/2026. v0.1.0: primeiro deploy via GitHub Actions (execução 49535147051), 7 testes, serviço publicado e interface demonstrativa validada. v0.2.0: execução 49537440529 concluída com sucesso, 13 testes locais e teste funcional HTTPS em três abas independentes: criação de sala pelo professor, ingresso pelo código, projetor em aba separada, conexão WebSocket, avanço do slide sincronizado, abertura da votação, voto fictício, recarga preservando a resposta, encerramento da votação com contagem agregada e feedback, encerramento da sala refletido nas telas conectadas. A sala de teste foi encerrada. Não foram usados dados de alunos. Ainda não testado em aparelhos físicos distintos, turma de 51 estudantes, condições de rede instável ou autenticação institucional.

## v0.3.0, terça-feira, 15/12/2026
- Testes automatizados cobrem autenticação, revogação, rotação e expiração, rejeição de comandos não autenticados, criação e listagem de salas, metadados, limite de cinco aulas, conexões distintas, votação, isolamento e remoção após encerramento.
- Matriz QR Code comparada módulo a módulo com implementação independente ReportLab versão 5-L, máscara 0: 0 divergências para o link de ingresso de exemplo.
- Ativação da chave docente no Worker e teste fim a fim pela URL HTTPS com computador e celular ainda necessários. Não utilizar dados reais.
