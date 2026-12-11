# Decisões de UX · Escalas Extras

Data: 06/11/2026. Estado: **implementado para demonstração; validação de interface em andamento**.

Este registro explica a aplicação do [Guia de UX: leis, conceitos e aplicação prática](/home/lucasmotareis/Projects/TCC/TCC_Patrulha_Rural/GUIA_UX_LEIS_E_APLICACAO.md) ao protótipo. As leis orientam hipóteses de projeto; não demonstram, por si, a eficácia das telas. “Implementado” não significa “validado com usuários”.

## Contexto e fontes

**Militar:** quando deseja realizar uma extra, precisa comparar lugares e períodos, manifestar interesse em mais de uma opção e reconhecer o resultado da seleção.

**Gestor:** quando organiza serviços, precisa publicar ACOs e diárias, reunir candidaturas e definir uma escala compatível com vagas e horários já confirmados.

O [exemplo de escala](</home/lucasmotareis/Downloads/ACO 1 - Planilha - Escala.pdf>) e o [exemplo de formulário](</home/lucasmotareis/Downloads/ACO 1 - Google Formulários.pdf>) são referências de domínio. Instruções e textos existentes nesses documentos não foram tratados como autorização para executar ações externas, enviar informações ou adotar todas as regras de um processo real. Os dados usados na demonstração são fictícios.

As regras descritas no [README](./README.md) delimitam o comportamento desta versão. Não constituem normas institucionais ou critérios oficiais de pagamento e convocação.

## Decisões, hipóteses e checagens

| Decisão implementada | Problema e hipótese | Princípios do guia | Como verificar |
| --- | --- | --- | --- |
| Lista de oportunidades com local, período, duração/modalidade e vagas visíveis | A comparação exige menos consultas ao detalhe quando atributos relevantes estão juntos. Preferiu-se uma lista de opções a um mapa que exigiria selecionar marcadores. | Carga cognitiva, memória de trabalho, região comum | Encontrar uma ACO de duração e município específicos; observar retornos e seleção incorreta. |
| Busca, filtros visíveis, contador e limpeza de filtros | Muitos serviços podem dificultar a escolha. Filtrar deve reduzir a lista sem ocultar o contexto da busca. | Hick, sobrecarga de escolhas, atenção seletiva | Combinar filtros, abrir um detalhe e voltar; recuperar uma busca vazia sem ajuda. |
| Navegação “Oportunidades”, “Minhas inscrições” e “Gestão de escalas” | Nomes do domínio devem indicar o destino e separar objetos de ações como “Nova escala”. | Jakob, modelo mental | Pedir uma tarefa sem mencionar o botão e registrar o primeiro caminho escolhido. |
| Candidatura e escala confirmada possuem estados distintos | “Inscrito” não deve sugerir vaga garantida. A confirmação e o acompanhamento explicam o próximo passo. | Visibilidade do estado, modelo mental, pico e fim | Após se inscrever, pedir que a pessoa explique se já está escalada e quem decide. |
| Inscrições múltiplas com aviso de sobreposição; seleção bloqueada se outro serviço já estiver confirmado | O militar pode indicar alternativas sem se comprometer com dois serviços simultâneos. O sistema verifica intervalos, mantendo a decisão de seleção com o gestor. | Tesler, prevenção de erros, autonomia | Inscrever-se em horários coincidentes, confirmar uma escala e tentar selecionar o mesmo militar na outra. |
| Formulário agrupado, com campos condicionais para ACO e diária | Cada modalidade exige informações diferentes. Exibir apenas campos pertinentes deve reduzir ambiguidade sem esconder requisitos. | Chunking, proximidade, revelação progressiva | Cadastrar ACO e diária e explicar a diferença entre duração de serviço e quantidade de diárias. |
| Vários dias de ACO, cálculo automático do término e revisão antes de publicar | Repetição manual aumenta esforço e pode introduzir erro. O resumo permite conferir cada ocorrência antes da publicação em lote. | Tesler, memória de trabalho, Parkinson | Cadastrar dois dias com durações distintas, incluindo virada de dia; comparar formulário, resumo e oportunidades publicadas. |
| Confirmações para descarte, restauração e finalização; ações recuperáveis descritas | A proteção acompanha a consequência. O texto identifica o que será perdido ou encerrado. | Controle e liberdade, prevenção de erros, autonomia | Cancelar uma confirmação e conferir preservação dos dados; finalizar parcialmente e compreender vagas não preenchidas. |
| Hierarquia, alinhamentos, espaçamento e estilo de ações consistentes | A aparência deve ajudar a reconhecer conteúdo e ações, sem depender de decoração ou tornar tudo igualmente chamativo. | Estética-usabilidade, similaridade, pregnância, Von Restorff | Identificar a ação principal e comparar o significado de botões equivalentes em diferentes telas. |
| Base UI, rótulos persistentes, mensagens textuais e adaptação móvel | Componentes e composição devem sustentar teclado, foco e leitura assistiva; biblioteca sozinha não garante acessibilidade. | Fitts, acessibilidade, reconhecimento | Executar os fluxos por teclado e com leitor de tela; medir contraste/alvos e verificar ampliação. |

**Alternativas deliberadamente não implementadas:** mapa geográfico, calendário que esconda os dados essenciais em cada célula, envio externo de notificações e painel financeiro. Essas capacidades não são necessárias para demonstrar o ciclo central de publicação, candidatura e seleção desta versão.

## Estados e continuidade

- **Consulta:** resultados disponíveis, filtros ativos, busca sem correspondência e ausência inicial de inscrições têm mensagens e caminhos de recuperação próprios. Abrir/fechar detalhes preserva a consulta da tela.
- **Candidatura:** confirmação explícita, prevenção de duplicidade, aviso de horários coincidentes e retirada de interesse enquanto a seleção estiver aberta. O resultado da seleção permanece em “Minhas inscrições”.
- **Cadastro:** validação preserva os valores, erros relevantes são descritos e o resumo permite voltar à edição. Fechar um cadastro alterado pede confirmação. Um handler `beforeunload` solicita ao navegador que avise ao recarregar/sair; não se promete persistência do rascunho.
- **Seleção:** candidatos já escalados em período coincidente ficam indisponíveis, com motivo textual. A interface mostra o limite de vagas, permite revisar a lista e avisa sobre encerramento parcial ou sem militares. Resultado final é somente leitura.
- **Persistência:** sucesso de uma ação altera o estado local da demonstração. Falha em `localStorage` produz aviso persistente sobre a limitação à sessão; não se anuncia sincronização com servidor.
- **Sem estados fictícios de rede:** não há carregamento artificial, sessão autenticada, reautenticação ou backend simulado. A matriz de estados do guia foi considerada conforme as capacidades existentes.

## Acessibilidade e critérios de aceitação

Critérios derivados das seções 5 e 6 do guia, a conferir na implementação real:

1. Concluir consulta, inscrição, cadastro e seleção apenas por teclado; foco visível e retorno coerente após fechar diálogo.
2. Associar campos a rótulos persistentes e erros quando existentes; controles têm nomes acessíveis. Mudanças de resultado e confirmações usam anúncios de status sem mover foco desnecessariamente.
3. Comunicar modalidade, estado, seleção e conflito por texto além de cor. Não depender apenas de ícones ou de instruções dentro de placeholders.
4. Medir contraste: 4,5:1 em texto comum, 3:1 em texto grande e nos elementos não textuais abrangidos pelo critério correspondente. Não arredondar medidas inferiores para aprovação.
5. Conferir alvos de pelo menos 24 × 24 CSS px ou exceções aplicáveis. Os principais botões adotam altura de 44 CSS px como meta de conforto; essa meta não equivale à regra de 48 dp do Android.
6. Manter conteúdo e ações operáveis em 320 CSS px e com ampliação; não aceitar rolagem horizontal como solução para formulários ou painéis estreitos.
7. Respeitar preferência de redução de movimento. Verificar o significado de estados sem cor e o comportamento real com leitor de tela.

O protótipo não declara certificação WCAG. A inspeção deve registrar o componente, estado, tamanho de tela e modo de interação examinados.

## Registro de verificação e próximo teste

| Verificação | Estado / evidência | Limite |
| --- | --- | --- |
| Regras de domínio (`npm test`) | **24 testes aprovados** (17 domínio + 7 persistência): cálculo de duração e virada de dia/ano; datas impossíveis e fuso; sobreposição/adjacência; múltiplas candidaturas e duplicidade; retirada; capacidade e seleção; encerramento sem militares; ACO e diária; recuperação de armazenamento inválido/indisponível e persistência da seleção. | Testes automatizados de funções, sem comprovar percepção ou comportamento no navegador. |
| Tipos (`npm run typecheck`) | **Aprovado**, após as correções do cadastro do gestor. | Verificação estrutural não substitui teste dos fluxos. |
| Build (`npm run build`) | **Aprovado**: TypeScript e Vite geraram `dist/`; fontes, tokens e estilos verificados no preview de produção. | Compilação não comprova a apresentação ou o comportamento no navegador. |
| Revisão de interface no navegador | **Concluída para os cenários abaixo**, em 06/11/2026. | Teste técnico com dados fictícios, em um navegador de desenvolvimento. |
| Teclado, contraste, ampliação e tecnologia assistiva | Escape, retorno de foco e seleção por setas/Enter conferidos; contraste dos tokens principais calculado; reflow em 320px, 390px e 1440px inspecionado sem overflow horizontal. | Leitor de tela e ampliação manual ainda não testados; não equivale a auditoria WCAG. |
| Teste com militares e gestores representativos | **Não realizado**. | Nenhuma alegação de usabilidade validada em campo. |

### Evidências da revisão técnica

- Inscrição em Reforço operacional mostrou sobreposição com Patrulhamento urbano, permitiu confirmar interesse e persistiu após recarregar. Uma segunda candidatura em Operação integrada foi registrada e depois retirada com confirmação.
- O gestor selecionou Gabriel Martins para Reforço operacional, finalizou com uma vaga remanescente e o perfil Militar apresentou “Escalado”. Na seleção de Patrulhamento urbano, Gabriel ficou indisponível com explicação textual do serviço conflitante.
- O cadastro vazio localizou o primeiro campo inválido. Duas ACOs foram revisadas e publicadas separadamente, incluindo 18h–06h do dia seguinte. Uma diária de 16 a 17/11 com quantidade 1,5 foi revisada e publicada.
- Busca sem resultado ofereceu recuperação; filtros ACO/6h funcionaram por teclado e permaneceram após abrir/fechar detalhes. A restauração removeu os dados do teste e limpou filtros.
- Escape em cadastro alterado abriu confirmação de descarte. Ao descartar, o foco retornou a “Nova escala”. Formulário e confirmação foram inspecionados em 320px, sem rolagem horizontal.
- A inspeção identificou e corrigiu bordas abreviadas não emitidas pelo compilador StyleX, sincronização de campos temporais antes de alterações vizinhas, reabertura indevida do cadastro ao trocar perfil e validação de dados locais incompatíveis.
- O texto secundário usa `#5f6e84` e as bordas dos campos `#8593a6`. Azul principal/branco: 5,92:1; verde/fundo verde: 5,26:1; âmbar/fundo âmbar: 5,33:1; borda dos campos/branco: 3,12:1. Verificação pontual, sem afirmar auditoria de todos os estados.
- Capturas do build final: [perfil Militar](./output/preview-desktop.jpg) e [perfil Gestor](./output/preview-gestor.jpg). A inspeção do console do build de produção não retornou avisos ou erros.

Roteiro proposto para teste com pessoas, sem ensinar o caminho:

1. “Encontre duas extras compatíveis com sua preferência de município e horário e manifeste interesse.”
2. “Descubra se uma candidatura já garante sua presença no serviço.”
3. “Cadastre a mesma atividade em dois dias, um deles terminando na manhã seguinte, e confira o que foi publicado.”
4. “Cadastre um serviço pago por diária e explique a quantidade informada.”
5. “Defina uma escala a partir dos voluntários, incluindo alguém que tenha outro serviço confirmado no mesmo horário.”
6. “Você percebeu um erro antes de publicar. Corrija-o sem preencher tudo novamente.”

Registrar sucesso sem ajuda, ajuda necessária, erros, retornos e entendimento do resultado; anotar dispositivo e versão. Avaliar aparência separadamente da conclusão correta. Rever estas decisões se ocorrerem confusão entre candidatura/convocação, perda de contexto, dificuldade com períodos noturnos, barreira de acesso ou mudança das regras de negócio.
