# Etapa 01 | Especificação funcional v0.1

## Objetivo
Permitir que um professor conduza apresentações sincronizadas e atividades formativas nos navegadores dos estudantes. O piloto será realizado na disciplina Pesquisa em Ciências da Saúde. A expansão institucional depende de avaliação e autorização.

## Atores e cenários
- Professor: autenticar-se; manter biblioteca; criar e encerrar sala; apresentar; liberar questões; acessar resultados.
- Estudante: acessar código ou link da sala; visualizar slide atual; responder atividade; enviar dúvidas; reconectar sem perder respostas confirmadas.
- Projetor: exibir apresentação em tela cheia e resultados coletivos; nunca obter informações individuais ou segredos de professor.
- Administração (posterior ao piloto): administrar permissões, retenção, auditoria e suporte.

## Requisitos priorizados
| ID | Requisito | Entrega | Aceite |
|---|---|---|---|
| RF01 | Portal com as três interfaces | 0.1 | Navegação e responsividade local |
| RF02 | Health e assets | 0.2 | URL HTTPS e endpoint 200 na Cloudflare |
| RF03 | Sala e ingresso com código de oito caracteres e QR | 0.3 | Um professor e dois alunos ingressam na mesma sala, com autorização isolada |
| RF04 | Importação e visualização de PDF | 0.4 | PDF de exemplo e navegação nos três perfis |
| RF05 | Controle sincronizado por WebSocket | 0.5 | Alteração de slide nos dois dispositivos; reconexão e estado atual |
| RF06 | Perguntas e enquetes | 0.6 | Uma resposta por participante por questão, agregados coerentes |
| RF07 | Presença identificada, opcional | 0.7 | Critérios aprovados, registro e exportação |
| RF08 | Relatórios e CSV | 0.8 | Totais reconciliados, acesso apenas autorizado |
| RF09 | Segurança e privacidade | Contínuo / 0.9 | Testes de autorização, privacidade, resiliência e acessibilidade |
| RF10 | Aula piloto | 1.0 | Validação documentada e correções prioritárias |

## Requisitos não funcionais propostos
- Uso em navegador sem instalação, com mobile-first e controles por teclado.
- Alvo inicial: 100 participantes simultâneos por sala, 5 salas simultâneas (metas ainda não medidas).
- Alvos: latência P95 de sincronização menor que 1 s e reconexão menor que 5 s após restabelecimento de rede, sem perda de respostas confirmadas.
- PDF de até 50 MB como meta a verificar, sem processamento arbitrário de arquivos executáveis.
- Não registrar nomes, matrículas ou respostas reais até aprovação de privacidade, autorização e armazenamento seguro.
- Linguagem em português do Brasil. Horários exibidos em America/Sao_Paulo; registros técnicos em UTC.
- Testar conexão instável e aparelhos de menor capacidade.
- Priorizar navegação clara e legibilidade de projeção.

## Fora do escopo inicial
PPTX, inteligência artificial, LMS, múltiplas instituições, notas oficiais, dados clínicos, analytics de terceiros, gravação de aulas.
