export const pilotRoom = Object.freeze({
  title:"Piloto UnciClass: da pergunta à evidência",
  description:"Simulação didática de 20 minutos, sem dados pessoais, notas ou frequência oficial."
});
export const pilotActivities = Object.freeze([
  {id:"aquecimento",label:"1. Enquete de abertura",page:0,kind:"poll",prompt:"Qual etapa merece mais atenção ao iniciar uma pesquisa fictícia?",options:["Formular a pergunta","Escolher o delineamento","Planejar a mensuração"],correct:0,feedback:"after",explanation:""},
  {id:"delineamento",label:"2. Múltipla escolha",page:1,kind:"multiple",prompt:"Para estimar a prevalência de um agravo em uma população fictícia em um momento definido, qual delineamento é mais adequado?",options:["Ensaio clínico randomizado","Estudo transversal","Relato de caso"],correct:1,feedback:"after",explanation:"O estudo transversal estima a prevalência em uma população definida em um momento ou período de referência."},
  {id:"mensuracao",label:"3. Verdadeiro ou falso",page:2,kind:"boolean",prompt:"Padronizar a mensuração antes da coleta ajuda a reduzir a variabilidade entre avaliadores.",options:[],correct:0,feedback:"immediate",explanation:"Treinamento, procedimentos e critérios uniformes ajudam a reduzir diferenças entre avaliadores."},
  {id:"nuvem",label:"4. Nuvem de palavras",page:2,kind:"cloud",prompt:"Em até três palavras, cite um cuidado com a mensuração em um estudo fictício. Não informe nomes.",options:[],correct:0,feedback:"after",explanation:""},
  {id:"aberta",label:"5. Pergunta aberta",page:2,kind:"open",prompt:"Como você treinaria dois avaliadores para medir a mesma variável em um estudo fictício? Responda sem dados pessoais.",options:[],correct:0,feedback:"after",explanation:""}
]);
