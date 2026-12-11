# Escalas Extras · PMTO

Protótipo navegável para concentrar oportunidades de ACO e diárias de um batalhão da Polícia Militar do Tocantins. A demonstração apresenta o fluxo do militar que manifesta interesse e o fluxo do gestor que publica oportunidades e define a escala.

Implementado com **React, TypeScript, StyleX e Base UI**, usando Vite. Não há backend nem autenticação: “Visualizar como” alterna os dois perfis da demonstração no mesmo navegador.

## Executar localmente

Use Node.js `20.19+` da linha 20 ou `22.12+`, conforme o requisito do Vite instalado, e npm.

```bash
npm install
npm run dev
```

Abra o endereço local exibido pelo Vite. O script de desenvolvimento escuta em `0.0.0.0`; para restringi-lo à própria máquina, use `npm run dev -- --host 127.0.0.1`.

```bash
npm run typecheck  # Verificação de tipos, sem gerar arquivos
npm test          # Testes de domínio e persistência
npm run build     # TypeScript e compilação de produção em dist/
npm run preview   # Servir localmente a compilação de produção
```

Nenhum desses comandos publica o protótipo em um serviço externo.

## Explorar os dois perfis

1. No perfil **Militar**, consulte “Oportunidades” e abra **Ver oportunidade** para conferir local, período, orientações e os voluntários inscritos. Cada voluntário da demonstração tem um retrato fictício. “Quero me inscrever” registra interesse, sem garantir vaga.
2. Inscreva-se em mais de uma oportunidade. A sobreposição com outra candidatura ou escala gera um aviso; ainda é possível confirmar o interesse.
3. Em **Minhas inscrições**, acompanhe “Aguardando seleção”, “Escalado” e “Não selecionado”. Uma candidatura pendente pode ser retirada enquanto as inscrições estiverem abertas.
4. Alterne para **Gestor**. Em “Nova escala”, escolha ACO ou diária, preencha os dados, revise e publique. Para ACO, escolha a fila Comum ou Disputada e indique se há deslocamento obrigatório. Nesse caso, informe os minutos previstos de ida e volta. Vários dias de ACO geram oportunidades independentes com a mesma fila e previsão de deslocamento.
5. Use “Gerenciar” para selecionar os inscritos. Na ACO, a lista sugere a ordem pelo rodízio. A seleção respeita o limite de vagas e verifica conflitos de horário nas duas modalidades.
6. Revise e confirme a escala. A finalização encerra as inscrições. Depois que uma ACO terminar, o gestor pode registrar a execução de cada militar escalado.
7. Em **Ver escala**, use **Baixar escala em PDF** para gerar o documento com os militares escalados. Na revisão do PDF, confira os turnos e preencha os campos complementares, quando disponíveis.

“Como funciona” explica o fluxo dentro do aplicativo. “Restaurar demonstração” substitui as alterações locais pelos exemplos iniciais, após confirmação.

## Transparência e rodízio de ACOs

- Em **Gestão de escalas**, abra **Tribunal do Júri — exemplo de rodízio** para comparar três inscritos fictícios para uma vaga. A lista mostra Lívia Rocha, que já fez uma ACO comum com deslocamento, Rafael Gomes, que ainda não realizou nenhuma, e André Lima, que já realizou um Júri.
- Em **Transparência de ACOs**, os dois perfis consultam a lista nominal com a quantidade de ACOs realizadas e as horas cumpridas. O militar vê seu extrato, e o gestor pode consultar o extrato e a pontuação de cada militar.
- O rodízio considera as ACOs dos últimos 90 dias no horário do Tocantins e as reservas de escalas futuras. Na fila Comum, uma ACO de 6h vale 1 ponto e uma de 12h vale 2. Tem prioridade quem soma menos pontos e, no empate, quem está há mais tempo sem uma ACO realizada.
- Na fila Disputada, tem prioridade quem recebeu menos vagas disputadas, incluindo reservas. No empate, vem primeiro quem tem mais créditos. Cada ACO comum confirmada vale 1 crédito. Qualquer ACO confirmada com pelo menos 120 minutos de deslocamento obrigatório (ida e volta) vale mais 1. Marcar “Não realizada” libera a reserva e exclui os créditos daquela ACO.
- A escala guarda a ordem e os critérios da decisão. O gestor registra uma justificativa quando escolhe fora da ordem ou separa candidatos empatados. Os filtros do relatório mudam os totais e a procura por vaga. O término do turno define o dia no relatório.

## Dados e regras da demonstração

- No cadastro ou em **Gerenciar → Editar imagem do evento**, envie uma imagem ou escolha uma já salva. Os dois perfis veem a imagem no mesmo navegador. A biblioteca usa IndexedDB e mantém as imagens após recarregar a página e restaurar os exemplos.
- Os militares, inscrições e atividades são **fictícios**. As referências dos anexos orientam o vocabulário e a organização das telas; não representam integração com os registros reais do batalhão.
- O estado é armazenado em `localStorage`, na chave `pmto-escalas-demo-v1`, apenas no navegador e origem utilizados. Alternar perfis preserva o mesmo conjunto de dados.
- Se o navegador impedir a gravação, a aplicação informa que as alterações duram apenas na sessão atual. Dados locais incompatíveis ou ilegíveis são substituídos por exemplos, com aviso.
- Os exemplos usam datas próximas à geração/restauração da demonstração. Não existe agenda conectada a serviço externo.
- Datas e horários usam **America/Araguaina**. Os dados de entrada são tratados com deslocamento explícito `-03:00`, incluindo serviços que atravessam meia-noite.
- ACO permite **6h ou 12h** de turno. Cada dia possui início, duração e vagas próprios. As telas do militar mostram a fila e, quando houver deslocamento, o período da apresentação ao retorno previsto. Esse período entra na checagem de conflitos, e a execução pode ser confirmada após o retorno previsto. ACOs salvas antes desses campos são tratadas como Comuns, sem previsão de deslocamento.
- Diária tem período próprio, quantidade positiva de diárias por militar e vagas. A quantidade pode conter fração e não é deduzida automaticamente da duração do serviço.
- Vagas devem ser inteiras e maiores que zero. O número de candidatos pode superar o número de vagas; candidatura não reserva vaga. Não é possível repetir a inscrição na mesma oportunidade.
- Horários apenas adjacentes são permitidos. Uma sobreposição real impede a seleção do militar já escalado, inclusive entre ACO e diária.
- O gestor pode finalizar com vagas sobrando ou sem militares, após aviso e revisão. Inscritos fora da seleção recebem “Não selecionado”.

## Limites

O protótipo não calcula valores, realiza pagamentos, exporta escalas oficiais, envia notificações, autentica pessoas nem sincroniza dados entre dispositivos. A alternância de perfis não é um controle de acesso. A composição da escala finalizada permanece fixa. O gestor pode registrar e corrigir a execução depois do término da ACO.

Cadastros ainda não publicados não são rascunhos persistidos. Fechar o formulário com alterações pede confirmação; recarregar ou sair da página tenta acionar o aviso nativo do navegador. O navegador controla a exibição desse aviso.

As escolhas de UX, hipóteses e roteiro de avaliação estão em [UX_DECISIONS.md](./UX_DECISIONS.md). O documento distingue funcionalidades implementadas de verificações efetivamente concluídas.

## Verificação

Com a tela de transparência, **34 testes automatizados**, a verificação TypeScript e o build de produção passaram. No navegador, foram verificados a seleção por teclado, a justificativa persistida após recarga, o bloqueio de horário, a conversão de reserva em ponto realizado e a consulta pelos dois perfis em 320px e no desktop.

A revisão incluiu inscrições múltiplas, aviso de sobreposição, seleção parcial, bloqueio de escala dupla, resultado no perfil militar, cadastro em lote, diária fracionária, retirada de candidatura, busca vazia, filtros, persistência e restauração. Foram conferidas telas de 320px, 390px e 1440px e interações de teclado/foco. Isso não substitui testes com usuários nem uma auditoria completa de acessibilidade; veja as evidências em [UX_DECISIONS.md](./UX_DECISIONS.md).

As capturas estão em [Militar](./output/preview-desktop.jpg), [Gestor](./output/preview-gestor.jpg) e [Transparência de ACOs](./output/preview-transparencia.jpg).

Os [retratos fictícios](./public/retratos) foram gerados com ImageGen e exportados como avatares WebP.

<details>
<summary>Prompt dos retratos</summary>

> Create one photographic avatar contact sheet for a Brazilian scheduling demo. Exactly 4 equal columns and 3 equal rows, aligned edge to edge, no margins, borders, labels or lettering. Center one clearly distinct fictional adult in each panel, front-facing head and shoulders, consistent soft studio light, muted gray-blue backdrop, everyday civilian clothing, no logos. Faces and hair comfortably inside each panel for circular cropping. Left to right: row 1 man, woman, man, woman; row 2 man, woman, man, man; row 3 woman, man, man, man. Vary ages, skin tones, hair and faces naturally across the twelve adults. Keep the grid perfectly straight and all panels equal.

</details>

A imagem ilustrativa de [Reforço operacional](./public/imagens-eventos/feira-municipal.webp) foi gerada com ImageGen.

<details>
<summary>Prompt da imagem do evento</summary>

> Wide 16:9 documentary photograph for a fictitious municipal event opportunity in a Brazilian scheduling app. A small outdoor community fair in a Tocantins-inspired town, with generic market tents and a few distant people walking, shade trees, and warm late-afternoon light. Capture a welcoming public space from ground level. Keep visual detail in the center for a wide card crop. Use a plausible Brazilian streetscape, no identifiable faces, no readable text, signs, logos, uniforms or weapons.

</details>
