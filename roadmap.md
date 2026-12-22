# Auditoria do sistema

## Correção de agendamentos
- [x] Permitir à administradora corrigir procedimento e valor, preservando pagamentos.
- [x] Conferir a edição no computador e celular com respostas simuladas, recusa real a cliente sem permissão e testes dos limites entre horários.
- [ ] Conferir salvamento de uma correção real — depende de um atendimento escolhido pela administradora; nenhum atendimento real foi modificado nos testes.
- [x] Identificar que a duração do procedimento anterior impedia encaixes antes de uma reserva.
- [x] Liberar encaixes anteriores apenas para administradora, com aviso e confirmação; conferir os horários 07:00, 07:30, 08:00 e 08:30 na tela com reservas simuladas, proteção das clientes e bloqueios manuais, e a regra real de conflito.
- [ ] Conferir criação real de um encaixe como administradora — nenhum atendimento real foi criado nos testes.

## Fotos das profissionais
- [x] Adicionar foto gerenciada pela administradora, separada da foto privada da conta.
- [x] Mostrar foto e nome na escolha da profissional no agendamento.
- [x] Conferir seleção real e exibição de foto no computador e celular; envio conferido com respostas simuladas.
- [ ] Cadastrar e conferir fotos reais — depende das fotos da administradora; envio real ainda não testado.

## Entrada por telefone
- [x] Implementar telefone e senha preservando contas existentes.
- [x] Conferir entrada, telefone duplicado, cadastro e recuperação pela administradora.
- [x] Liberar acesso imediato para novas contas, sem confirmação, conforme aprovado.

- [x] Inspecionar código, logs, definições do banco e páginas acessíveis.
- [x] Registrar problemas confirmados, impactos e verificações propostas.
- [x] Etapa 1: preços, confirmação, cancelamento, falhas de leitura e recuperação do pagamento.
- [x] Etapa 2: reservas e pacotes transacionais, disponibilidade e fuso do salão.
- [x] Etapa 3: confirmação de pagamentos e lembretes recuperáveis.
- [x] Etapa 4: consultas, atualização de telas e salvamentos consistentes.
- [x] Etapa 5: editores, validações, contato, sessão e celular.
- [x] Etapa 6: telas da cliente e da administradora conferidas; sem pagamentos reais.
- [ ] Testar um pagamento real pelo Mercado Pago — depende da dona do salão.
- [ ] Reavaliar segurança — depende de análise profunda na aba Segurança.