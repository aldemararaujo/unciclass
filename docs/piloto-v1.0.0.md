# Protocolo de implantação do piloto UnciClass v1.0.0

Responsável pelo piloto: Aldemar Araujo Castro. Disciplina: Pesquisa em Ciências da Saúde, UNCISAL. Data de preparação: terça-feira, 15/12/2026. A publicação desta versão disponibiliza o piloto; não comprova sua aprovação presencial ou autorização institucional.

## Plano operacional

1. Executar o roteiro público /piloto.html com 5 a 10 voluntários em horário controlado, sem dados reais nem valor acadêmico.
2. Em caso de aprovação, repetir com aproximadamente 51 estudantes, verificando antes a rede, o projetor e a capacidade compartilhada do Workers Free. Não contratar serviços nem aumentar limites.
3. Realizar os três slides nativos, cinco atividades de exemplo, duas verificações de sessão (ingresso e reconexão), uma chamada experimental, exportação e encerramento.
4. Usar apenas dados fictícios. Participar voluntariamente, oferecer alternativa em texto, sem penalidade. Não inserir nomes, matrículas, informações clínicas, notas ou frequência nominal.
5. Não produzir carga artificial em produção. A simulação isolada v0.9.0 já exercitou 80 sessões, não mediu capacidade de rede real.

## Medição

Antes e após cada rodada, registrar horário de Brasília, número de voluntários, sessões abertas, conexões simultâneas, navegador/tipo de aparelho sem identificadores, qualidade percebida da rede, quantidade de operações e falhas. No painel Cloudflare, consultar métricas do Worker unciclass e uso compartilhado da conta (quando disponível). Registrar janela da medição e unidade de cada métrica; não confundir mensagens WebSocket, requisições, CPU ou linhas armazenadas. Não inferir uso exclusivo se a métrica for agregada da conta. Durante a aula, medir pelo menos 20 comandos de controle e observações em dispositivos diferentes, do acionamento à atualização visível. O RTT da aplicação não substitui esta medição.

| Critério | Meta | Resultado presencial |
|---|---|---|
| Admissão e bloqueio | Ingressos esperados; novas sessões rejeitadas quando bloqueado | Pendente |
| Sincronização | 95% dos comandos em até 2 s em rede estável | Pendente |
| Respostas, frequência experimental e relatório | Zero perda, inconsistência ou duplicação por sessão | Pendente |
| Reconexão | Retoma página e resposta; sem novo ingresso | Pendente |
| Acessibilidade | Teclado, zoom e leitor de tela em aparelhos físicos; alternativa disponível | Pendente |
| Consumo | Sem falhas por quota; margem efetiva no plano gratuito | Pendente |
| Encerramento | Código antigo indisponível; estado da sala removido | Pendente |

## Ficha de resultado agregado

- Data (dia da semana) e horário:
- Rodada (grupo reduzido / turma):
- Participantes previstos / sessões registradas:
- Pico de conexões:
- Comandos confirmados / comandos observados:
- Comandos em até 2 segundos / comandos observados:
- Respostas esperadas e observadas, por atividade:
- Confirmações experimentais esperadas e observadas:
- Reconexões bem-sucedidas / tentativas:
- Métricas Cloudflare antes/depois e janela:
- Falhas técnicas e alternativas adotadas:
- Resultado: pendente / aprovado para próxima rodada / interrompido:
- Correções necessárias:

## Critérios de governança antes de qualquer uso real

A autenticação é experimental; sessões não representam identidades individuais. Não há autorização institucional presumida. Antes de dados pessoais ou frequência oficial, definir responsáveis, finalidade, necessidade, base jurídica aplicável, informação aos participantes, retenção, acesso, resposta a incidentes, direitos dos titulares, avaliação de segurança e aprovação institucional. A v1.0.0 não altera a política de tratamento; mantém apenas material fictício e o armazenamento temporário existente. Os resultados do piloto são operacionais, não pesquisa com participantes humanos nem avaliação de aprendizagem formal; qualquer uso para pesquisa requer análise ética e institucional específica.

## Contingência

Se houver falha crítica, discrepância, instabilidade persistente, falta de dispositivo ou quota próxima do limite, interromper a interação digital, usar o material em texto, registrar somente ocorrências agregadas e corrigir antes de repetir. Manter a aula presencial sem depender da plataforma. Nenhuma contratação automática.
