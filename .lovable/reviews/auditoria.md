# Auditoria — Salão Naylza Reis

## Resultado e limites

Revisei as rotas, componentes próprios, formulários, hooks, consultas, integrações, pagamentos, pacotes e migrações. Conferi também definições e índices do banco em uso, páginas públicas e páginas autenticadas acessíveis à conta disponível.

- O registro mais recente indica **build OK**. A mensagem TS2339 enviada pelo aplicativo não corresponde ao conteúdo atual de `src/routes/__root.tsx`.
- As páginas visitadas não produziram erros de JavaScript nem respostas HTTP de erro durante essa navegação.
- Confirmei visualmente um problema na confirmação de uma reserva real e o corte da localização em celular de 320 px.
- O banco tem uma reserva e nenhum pagamento aprovado; não há divergência financeira nos registros atuais. Isso não elimina os defeitos de processamento abaixo.
- Não alterei funcionalidades, dados, dependências ou aparência. Não fiz cobranças, cancelamentos, exclusões nem envios de WhatsApp.
- A conta disponível tem acesso de profissional, não de administrador. Os editores administrativos foram revisados pelo código, mas os CRUDs de administrador ainda precisam de testes com uma conta de teste autorizada.
- Não há testes automatizados da aplicação no projeto. Não é possível garantir ausência de todos os bugs nem declarar o sistema pronto para produção com esta revisão.

## Problemas confirmados

### Prioridade 1 — Reservas, dinheiro e sessões

1. **A lista de serviços pode travar ao mostrar um preço sem promoção.** `PriceTag` chama a si mesmo no caso sem promoção, criando recursão infinita. A navegação inicial mostra categorias e não exercita esse ramo. Corrigir a alternativa para exibir apenas o preço formatado. Evidência: `src/routes/_authenticated/booking.tsx:135–145`.

2. **Horários parcialmente sobrepostos podem ser reservados.** A disponibilidade do cliente consulta apenas reservas que ele pode ler; o índice existente impede somente duas reservas com a mesma profissional e o mesmo início. Não impede, por exemplo, 10h30 dentro de um atendimento de 10h às 11h. O banco em uso confirma esse índice e não tem um gatilho de conflito de intervalos. Criar uma consulta de disponibilidade sem dados pessoais e uma reserva transacional que impeça intervalos sobrepostos. Evidências: `booking.tsx:187–224`, `src/lib/payments.functions.ts:46–60`, índice `appointments_unique_active_slot`.

3. **A confirmação de pagamentos pode perder ou duplicar crédito.** O recebimento do Mercado Pago aprova o pagamento e atualiza a reserva em operações separadas, sem conferir todos os erros. Uma falha entre as duas operações impede a recuperação na repetição; notificações simultâneas podem repetir crédito ou sobrescrever valores. Consolidar a confirmação em uma operação transacional, repetível sem duplicação. Evidência: `src/routes/api/public/mercadopago.webhook.ts:28–74`.

4. **É possível gerar várias cobranças para o mesmo saldo.** Cada tentativa cria um pagamento novo, sem reutilizar a cobrança pendente. Dois links podem receber dinheiro; o limite aplicado ao crédito da reserva oculta o excedente. Serializar a criação e reutilizar cobranças ativas, com conciliação explícita de excedentes. Evidências: `payments.functions.ts:191–218`, `mercadopago.webhook.ts:66`.

5. **Um pagamento atrasado tenta reativar uma reserva cancelada.** A confirmação não considera o cancelamento e escreve `confirmed` ou `paid`. Se o horário já foi ocupado, pode haver conflito depois de o pagamento ser aprovado. Preservar o cancelamento e encaminhar o valor para conciliação, sem reativação automática. Evidência: `mercadopago.webhook.ts:59–74`.

6. **O limite e a validade dos pacotes não são garantidos na reserva.** Consulta de saldo e inserção são separadas; duas tentativas podem consumir a última sessão. A função verifica a validade atual, não a data escolhida; o fluxo da equipe não chama a mesma verificação. Reservar e consumir sessões numa operação única, validando o período do pacote. Evidências: `payments.functions.ts:81–108`, `booking.tsx:297–311`, função em uso `package_remaining`.

7. **Sessões automáticas ignoram regras da agenda.** A função em uso não verifica expediente, folgas, intervalo de almoço nem compatibilidade da profissional com cada procedimento. A etapa do mesmo dia ignora bloqueios e validade; as próximas sessões detectam bloqueios apenas por seu início. Usar a mesma regra completa de disponibilidade para reservas manuais e automáticas. Evidência: função `schedule_package_followups`, migração `0024_package_auto_schedule.sql:25–54`.

8. **Falhas nas próximas sessões ficam escondidas.** O erro da função de agendamento automático é ignorado e o fluxo continua como sucesso. Informar quantas sessões foram criadas e qualquer resultado parcial, permitindo recuperação sem duplicar a primeira reserva. Evidências: `payments.functions.ts:109–111`, `booking.tsx:312–325`.

9. **Uma falha ao abrir o pagamento impede a tentativa seguinte.** A reserva é criada antes da cobrança; se a integração falha, ela permanece pendente e o botão de tentar novamente encontra conflito. Tornar a tentativa recuperável com a mesma reserva, ou desfazer a reserva ainda não cobrada. Evidência: `payments.functions.ts:136–174`.

10. **Sinal manual e sinal online usam regras diferentes.** A confirmação manual usa a porcentagem global, enquanto o pagamento online considera a porcentagem específica da cliente. Consolidar o cálculo e conferir o valor efetivamente recebido. Evidências: migrações `0010_staff_confirm_deposit.sql:12–16` e `0021_service_order_client_percent.sql:4–5`.

11. **Reserva confirmada sem sinal aparece como aguardando Mercado Pago.** Reproduzido com a reserva existente: status `confirmed`, pagamento no salão, valor pago zero; a tela exibiu “Quase lá!” e aguardou pagamento. A tela decide pelo dinheiro pago em vez do status e da forma de pagamento. Corrigir estados, mensagens e atualização automática. Evidência: `src/routes/_authenticated/confirmation.tsx:33–71`.

12. **Cancelamento afirma solicitar reembolso sem solicitá-lo.** O fluxo só muda o status, mas informa que o reembolso foi solicitado. Ajustar a mensagem ao processo real; não adicionar reembolso automático sem definir a política. Evidência: `src/routes/_authenticated/appointments.tsx:42–54`.

13. **Horário depende do fuso do aparelho.** A criação de horários usa `setHours()` local, enquanto promoções usam São Paulo. Uma cliente em outro fuso pode salvar um horário diferente do escolhido. Centralizar conversão e exibição no fuso do salão. Evidências: `src/lib/salon.ts:77–89`, `src/lib/promotions.ts:8–12`.

### Prioridade 2 — Falhas silenciosas e administração

14. **Erros de leitura parecem listas vazias ou agenda livre.** Consultas secundárias de clientes, comissões, agenda e uso de pacotes ignoram erros. O editor da página inicial pode ficar permanentemente em “Carregando…”. Tratar carregamento, erro e vazio separadamente e bloquear ações dependentes de consultas que falharam. Evidências: `admin.clientes.tsx:56–65`, `admin.comissoes.tsx:41–51`, `admin.schedule.tsx:74–105`, `src/lib/packages.ts:47–64`, `admin.pagina-inicial.tsx:133–140`.

15. **Alguns salvamentos podem ficar incompletos e parecer concluídos.** Criação/edição/exclusão de clientes, exclusão de pagamentos e itens de pacote descartam resultados intermediários. Notas da cliente são gravadas antes da validação da senha. Validar antes de escrever, conferir cada resultado e agrupar operações relacionadas; mudanças de conta e cadastro precisam de recuperação explícita. Evidências: `src/lib/clients.functions.ts:29–61,92–95`, `admin.schedule.tsx:111–118`, `admin.services.tsx:749–751`, `admin.clientes.tsx:162–188`.

16. **Envio de várias fotos pode conservar só a última.** O laço de uploads reaproveita a lista antiga ao atualizar o estado; edições concorrentes podem ser substituídas. Acumular resultados e atualizar o estado de forma funcional. Evidência: `admin.pagina-inicial.tsx:90–106,142`.

17. **Telas relacionadas podem continuar mostrando valores antigos.** Pagamentos manuais não atualizam todas as consultas de agenda e comissões; exclusões de serviço e mudanças na composição dos pacotes deixam outros consumidores sem atualização explícita. Centralizar consultas e suas dependências de atualização. Há também duas consultas com a mesma chave `services-admin` e ordenações diferentes. Evidências: `admin.caixa.tsx:301–303`, `admin.services.tsx:127–134,720–751`, `admin.salon.tsx:516–521`.

18. **Formulários aceitam valores incoerentes ou ficam presos.** Datas inválidas de pacote podem lançar exceção após marcar a operação como ocupada, sem recuperação; números fracionários não são rejeitados. Serviços substituem entradas inválidas por zero ou duração padrão. Intervalos de almoço e horários de promoção não têm validação completa. Aplicar validações compartilhadas e garantir liberação dos controles após falha. Evidências: `ClientPackagesEditor.tsx:13–14,58–64,144–154`, `admin.services.tsx:104–115`, `ScheduleTools.tsx:254–265`, `admin.salon.tsx:385–405`, `admin.promocoes.tsx:112–133`.

19. **Relatórios e buscas escondem registros sem deixar o limite claro.** Ranking mostra apenas dez linhas; pagamento manual exclui reservas com mais de 60 dias, mesmo com saldo. Clientes e comissões carregam conjuntos inteiros sem paginação. Explicitar filtros e limites, paginar listas e agregar relatórios. Não foi confirmado corte pelo limite do serviço de dados com a quantidade atual. Evidências: `admin.caixa.tsx:230,262–268`, `admin.clientes.tsx:56–64`, `admin.comissoes.tsx:41–51`.

20. **Lembretes falhos não são tentados novamente.** O envio marca `reminder_sent_at` antes de chamar o WhatsApp e não libera essa marca quando o envio falha. A consulta seguinte exige esse campo vazio, excluindo definitivamente a reserva. Separar a tentativa em andamento do envio confirmado e prever repetição segura. Evidência: `src/routes/api/public/whatsapp.reminders.ts:38,47–54,109–116`.

### Prioridade 3 — Interface, sessão e consistência

21. **Localização corta o conteúdo em celulares pequenos.** Reproduzido em 320 px: largura da página chega a 374 px; mapa e botões ultrapassam a tela. Em 375 px, não houve transbordamento global nessa medição. Ajustar dimensões mínimas e quebra dos botões sem redesenhar a página. Evidência: `src/components/HomeSections.tsx:187–205`.

22. **Telefone e mapa editáveis não atualizam todos os links.** A página mostra endereço e telefone configurados, mas WhatsApp e mapa do rodapé permanecem fixos. Derivar textos e destinos da mesma configuração. Evidências: `src/routes/index.tsx:9–10,147–157`, `HomeSections.tsx:195–203`.

23. **Alterar o e-mail do perfil não altera o e-mail de entrada.** O formulário modifica apenas o cadastro, sem explicar a diferença. Distinguir e-mail de contato de alteração de acesso, ou implementar a confirmação correspondente. Evidência: `src/routes/_authenticated/profile.tsx:55–68`.

24. **Algumas mensagens e etapas de acesso não refletem o comportamento.** “Lembrar meu login e senha” guarda apenas e-mail; cadastro informa sucesso sem distinguir conta que precisa confirmar e-mail. Há verificação atrasada de recuperação sem limpeza ao sair da página e saída de conta sem conferir o erro. Corrigir mensagens, validar cada ação e tratar término/falha de sessão. Evidências: `src/routes/entrar.tsx:66–67,88–104,189`, `src/routes/reset-password.tsx:62–68`, `profile.tsx:72–76`.

25. **Textos fixos contradizem configurações.** Diversas telas e metadados prometem 50% mesmo com sinal configurável, e dados da apresentação permanecem fixos apesar do editor. Remover promessas fixas onde o valor depende da configuração. Cada rota já possui `head`; completar os tipos de compartilhamento nas rotas que dependem apenas da raiz. Evidências: `entrar.tsx:20,123–124`, `admin.schedule.tsx:432`, `confirmation.tsx:71`, `index.tsx:16`.

## Segurança — somente resultados do verificador

O verificador consultado tem resultado atual de banco **incompleto**, aponta regras amplas de leitura em tabelas do catálogo/configuração/profissionais e regras amplas de download em `salon-images`. Isso precisa de classificação conforme o conteúdo que deve ser público; um catálogo público não é automaticamente um defeito.

Não há resultado recente de análise profunda disponível. A análise de dependências registrada é antiga (15/10/2026). **Execute uma análise na aba Segurança** antes de declarar o sistema seguro ou pronto para produção. Esta revisão não substitui essa análise e não realizou auditoria própria de segurança.

## Ordem proposta de correção

1. **Restabelecer os fluxos básicos:** preço sem promoção, confirmação por status, mensagem de cancelamento, falhas de leitura e recuperação de pagamento. Verificar preços comuns, pagamento no salão, pacote, consulta que falha e nova tentativa sem duplicação.
2. **Consolidar reservas e pacotes:** regras transacionais de conflito, validade, saldo, calendário e fuso, usadas por cliente, equipe e agendamento automático. Testar duas tentativas simultâneas, intervalos sobrepostos, último uso, vencimento, folgas, almoço e bloqueios.
3. **Consolidar pagamentos e lembretes:** confirmação única e atômica, cobranças pendentes reutilizáveis, pagamentos atrasados e tentativa segura de WhatsApp. Testar notificações repetidas/simultâneas e falhas entre etapas, sem cobrança real.
4. **Consolidar consultas antes de separar telas grandes:** eliminar duplicação de definições, unificar chaves e atualização de telas dependentes, validar antes de salvar e recuperar operações parciais. Testar falhas em cada etapa e retorno às telas sem recarregar.
5. **Corrigir os editores e a apresentação:** upload múltiplo, validações, limites de listas, links configuráveis, acesso/recuperação e corte no celular. Conferir desktop e celulares de 320 e 375 px, preservando a aparência.
6. **Verificação final:** manter testes de regressão no projeto, executar fluxos completos com uma conta de teste autorizada para cada papel e revisar erros novamente. Repetir a análise da aba Segurança. Registrar qualquer pendência e não afirmar garantia absoluta de ausência de bugs.

Cada etapa mantém o aplicativo utilizável, preserva funcionalidades e é verificada antes da seguinte. Não proponho reescrever o sistema ou atualizar dependências indiscriminadamente.

## O que aguarda aprovação

As correções acima ainda não foram aplicadas. A aprovação autoriza a execução por etapas; operações de teste que criem dados ou necessitem conta administrativa terão suas permissões solicitadas quando necessário.