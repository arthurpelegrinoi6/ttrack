// Textos (PT e EN) e formatação de datas e números no formato do idioma.
export let LANG = 'pt';
export const SITES = ['abd_l', 'abd_r', 'thigh_l', 'thigh_r', 'glute_l', 'glute_r', 'delt_l', 'delt_r'];

export function resolveLang(pref) {
  if (pref === 'pt' || pref === 'en') return pref;
  const l = (navigator.language || 'en').toLowerCase();
  return l.startsWith('pt') ? 'pt' : 'en';
}
export function setLang(l) { LANG = l === 'pt' ? 'pt' : 'en'; }

const DICT = {
  pt: {
    tabToday: 'Hoje', tabDoses: 'Doses', tabExams: 'Exames', tabYou: 'Você',
    yourProfile: 'Seu perfil', levelToday: 'Nível estimado hoje', noDoseYet: 'Registre sua primeira dose', ofPeak: '% do pico',
    st_rising: 'Subindo', st_peak: 'No pico', st_falling: 'Caindo', st_valley: 'Chegando no vale',
    peakOn: 'pico {when}', valleyOn: 'vale {when}',
    curveAria: 'Curva estimada dos últimos 7 dias e dos próximos 7, com o ponto de hoje marcado',
    minus7: '−7 dias', plus7: '+7 dias', today: 'Hoje', yesterday: 'ontem', tomorrow: 'amanhã', todayLow: 'hoje',
    disclaimerCal: 'Nível estimado, ajustado ao seu exame de {date}. Não é medição. Converse com seu médico.',
    disclaimerRel: 'Nível estimado, em % do seu pico. Registre um exame para ver o número. Não é medição. Converse com seu médico.',
    emptyCurve: 'Registre sua primeira aplicação para ver a curva.', logFirst: 'Registrar dose',
    doseTime: 'Hora da dose', tapToLog: 'toque para registrar', doseLate: 'Dose atrasada', doseToday: 'Dose de hoje', nextDose: 'Próxima dose: {when}',
    bloodTest: 'Exame de sangue', examNow: 'Hora de colher', inDays: 'Em {n} dias', inWeeks: 'Em {n} semanas', collectAtValley: 'colher no vale', examFirst: 'Registre seu primeiro exame',
    m_energy: 'Energia', m_libido: 'Libido', m_mood: 'Humor', m_sleep: 'Sono', noteOf: 'nota {n} de 5',
    yourCurve: 'Sua curva', estimate: 'Estimativa', nextSteps: 'Próximos passos', howAreYou: 'Como você está?', tenSeconds: '10 segundos', savedToday: 'Salvo hoje',
    yourPattern: 'Seu padrão', valley: 'Vale', peak: 'Pico',
    patternFlat: 'Até agora suas notas mudam pouco entre os dias de vale e os de pico.',
    patternHigherPeak: 'Sua nota de {m} fica em média {p} nos dias de pico e {v} nos dias de vale.',
    patternHigherValley: 'Sua nota de {m} fica em média {v} nos dias de vale e {p} nos dias de pico.',
    patternCaution: 'Baseado em {a} dias de vale e {b} dias de pico. É um padrão dos seus registros, não um diagnóstico. Converse com seu médico.',
    patternNeedMore: 'Ainda faltam dias de vale ou de pico para comparar. Siga fazendo o check-in.',
    patternTeaser: 'Faça check-in por 14 dias para ver seu padrão.',
    register: 'Registrar', noProtocol: 'Cadastre seu protocolo em Você.', dosesOf: '{a} de {b} doses', streakLabel: 'doses seguidas em dia', onTime: 'no horário', daysToNext: 'dias até a próxima',
    calendar: 'Calendário', prevMonth: 'Mês anterior', nextMonth: 'Próximo mês', applied: 'Aplicada', skipped: 'Pulada', planned: 'Prevista',
    history: 'Histórico', seeAll: 'Ver todas ({n})', noHistory: 'Nenhuma dose registrada ainda.', appliedU: 'Aplicada', skippedU: 'Pulada', lateU: 'Atrasada', skippedNote: 'Dose pulada', siteUnknown: 'Local não informado',
    lateHm: '{h}h{m} depois', lateM: '{m} min depois',
    examShort: 'Exame', nextCollect: 'Próxima coleta: {d}', collectHint: 'Colha de manhã, antes da dose. É o vale da curva.', everyWeeks: 'a cada {n} semanas', examEvery: 'Lembrar do exame',
    noExamYet: 'Nenhum exame registrado', noExamHint: 'Depois do primeiro resultado, o app avisa quando repetir.',
    totalT: 'Testosterona total', unit_ng: 'ng/dL', unit_nmol: 'nmol/L', onDate: 'em {d}', inRange: 'dentro da faixa combinada', belowRange: 'abaixo da faixa combinada', aboveRange: 'acima da faixa combinada',
    doctorRange: 'FAIXA DO SEU MÉDICO', yourBaselineShort: 'SEU BASELINE', examChartAria: 'Gráfico da testosterona total ao longo do tempo',
    mk_total: 'Testosterona total', mk_free: 'Testosterona livre', mk_e2: 'Estradiol', mk_hct: 'Hematócrito', mk_psa: 'PSA',
    mk_total_s: 'T total', mk_free_s: 'T livre', mk_e2_s: 'E2', mk_hct_s: 'Hct', mk_psa_s: 'PSA',
    refRange: '{a}–{b}', refUpTo: 'até {b}', refFrom: 'a partir de {a}', refLabel: 'Referência:', sinceLast: 'desde o último', same: 'igual',
    lastExam: 'Último exame · {d}', onlyTotal: 'Só a testosterona total foi registrada neste exame.', allResults: 'Todos os resultados',
    noExamsText: 'Registre um exame para o app ajustar a curva e mostrar o seu número.', addFirstExam: 'Registrar exame',
    refNote: 'Referências do seu laboratório. Converse com seu médico sobre qualquer resultado.', result: 'Resultado',
    you: 'Você', trackedWeeks: 'Registro há {n} sem.', startTracking: 'Comece registrando sua primeira dose', yourBaseline: 'Seu baseline', edit: 'Editar',
    unitBefore: '{u} antes do TRT', agreedRange: 'faixa combinada com o médico', yourProtocol: 'Seu protocolo', settings: 'Ajustes',
    medication: 'Medicamento', concentration: 'Concentração', dose: 'Dose', frequency: 'Frequência', routeTime: 'Via e horário', route: 'Via', route_im: 'Intramuscular', route_sc: 'Subcutânea',
    doctorReport: 'Relatório para o médico', reminders: 'Lembretes', on: 'Ligados', off: 'Desligados', language: 'Idioma', units: 'Unidades', yourName: 'Seu nome', optional: 'Opcional',
    backup: 'Cópia de segurança', about: 'Sobre', demoNote: 'Modo demonstração: dados de exemplo.', notAdvice: 'O T-Track não recomenda dose nem faz diagnóstico. Siga a orientação do seu médico.',
    f_weekly: '1x por semana', f_nweek: '{n}x por semana', f_daily: 'Todo dia', f_eod: 'Dia sim, dia não', f_everyN: 'A cada {n} dias',
    ester_cypionate: 'Cipionato de testosterona', ester_enanthate: 'Enantato de testosterona', ester_propionate: 'Propionato de testosterona', ester_undecanoate: 'Undecanoato de testosterona', ester_other: 'Outro', ester_other_h: 'Outro (meia-vida {n} dias)',
    suggested: 'Sugerido', neverUsed: 'nunca usado', daysAgo: 'há {n} dias', whereInject: 'Onde aplicar', syringeOf: 'Seringa de {n} mL', allSites: 'Mostrar todos os locais', fewerSites: 'Mostrar menos locais',
    date: 'Data', time: 'Hora', doseMgOnce: 'Dose desta aplicação (mg)', applied_btn: 'Apliquei', skipThis: 'Pulei esta', otherDateDose: 'Outra data ou dose', lessOptions: 'Fechar opções',
    notAdviceDose: 'O app não recomenda dose. Siga a orientação do seu médico.', dosesInMonth: '{a} / {b} doses no mês', close: 'Fechar', loggedOk: 'Dose registrada', skippedOk: 'Dose marcada como pulada',
    reportTitle: 'Relatório para o médico', period: 'Período', lastWeeks: 'Últimas {n} semanas', allTime: 'Todo o período', printSave: 'Imprimir ou PDF',
    estimatedCurve: 'Curva estimada', curveReportKey: 'Linha cheia: passado. Pontilhada: previsão.', checkinAvg: 'Check-ins (média das notas de 1 a 5)', days: 'Dias', valleyVsPeak: 'Dias de vale e dias de pico',
    noCheckins: 'Sem check-ins no período.', dosesTitle: 'Doses', repDoses: 'Aplicadas: {a} · Puladas: {b}', onTimePct: '{n}% no horário', site: 'Local',
    reportDisclaimer: 'Nível estimado por um modelo simples. Não é medição. O app não recomenda dose nem faz diagnóstico.',
    onb1Title: 'Dose, energia, libido, sono e exames. Tudo medido num app só.', onb1Sub: 'O T-Track junta o que a testosterona afeta e desenha o seu nível estimado entre uma dose e outra. Você para de adivinhar e começa a ajustar.', start: 'Começar',
    q1T: 'Qual testosterona você usa?', q1S: 'É o nome que está na caixa. Dá para trocar depois.',
    b_deposteron: 'Deposteron', b_deposteron_s: 'Cipionato de testosterona', b_durateston: 'Durateston', b_durateston_s: 'Mistura de 4 tipos de testosterona',
    b_nebido: 'Nebido', b_nebido_s: 'Undecanoato de testosterona', b_enanthate: 'Enantato', b_enanthate_s: 'Enantato de testosterona',
    b_unsure: 'Não sei', b_unsure_s: 'Começo com o mais comum e você confere depois',
    q2T: 'De quanto em quanto tempo você aplica?', q2S: 'Do jeito que está na sua receita.',
    fq_weekly: '1 vez por semana', fq_twice: '2 vezes por semana', fq_n10: 'A cada 10 dias', fq_n14: 'A cada 2 semanas', fq_n84: 'A cada 12 semanas', fq_other: 'Outro intervalo',
    q3T: 'Quando foi a última aplicação?', q3S: 'É dela que a sua curva começa.',
    lp_today: 'Hoje', lp_yesterday: 'Ontem', lp_other: 'Outra data',
    needEvery: 'Diga a cada quantos dias você aplica.', checkBox: 'Confira o nome na caixa e troque em Você, se precisar.',
    howMuchMl: 'Quanto você colocou na seringa?', howMuchMlHint: 'Só desta vez. Nas próximas, já vem preenchido.', needMl: 'Diga quantos mL você aplicou.',
    ester_blend: 'Mistura de 4 ésteres (Durateston)', onb1Note: 'Seus dados ficam só neste aparelho.',
    onb2Title: 'Seu protocolo', onb2Sub: 'Copie da sua receita. Dá para mudar depois.', halfLifeDays: 'Meia-vida (dias)', doseRx: 'Dose da receita', inSyringe: 'Na seringa de 1 mL',
    f_m_weekly: '1x por semana', f_m_twice: '2x por semana', f_m_custom: 'Dias fixos', f_m_eod: 'Dia sim, dia não', f_m_daily: 'Diário', f_m_everyN: 'A cada N dias', everyNDays: 'A cada quantos dias',
    continue: 'Continuar', back: 'Voltar', onb3Title: 'Quando você aplica?', onb3Sub: 'O lembrete chega no horário que você escolher.', reminderTime: 'Horário', tapToChange: 'Toque para mudar',
    lastDose: 'Última aplicação', noLast: 'Ainda não apliquei', haveLast: 'Informar a última aplicação', noLastInfo: 'Sem problema. A curva começa na primeira dose que você registrar.',
    eveBefore: 'Avisar também na noite anterior', freshStart: 'É minha primeira aplicação (não havia doses antes)',
    everyInfo: 'A aplicação se repete a cada {n} dias, contando da última.', everyDayInfo: 'A aplicação é todo dia.',
    onb4Title: 'Seu baseline', onb4Sub: 'Seu ponto de partida. Todo resultado novo é comparado com ele, não com a média dos outros homens. Pode pular.',
    totalBefore: 'Testosterona total antes do TRT', from: 'de', to: 'até', seeCurve: 'Ver minha curva', dontKnow: 'Não sei agora, preencho depois',
    save: 'Salvar', cancel: 'Cancelar', delete: 'Apagar', unitInfo: 'Muda como os números aparecem. 1 nmol/L = 28,84 ng/dL.',
    backupInfo: 'Seus dados ficam só neste aparelho. Baixe uma cópia de vez em quando e guarde onde quiser.', exportBtn: 'Exportar cópia de segurança', restoreBtn: 'Restaurar cópia', eraseBtn: 'Apagar tudo',
    eraseTitle: 'Apagar tudo?', eraseText: 'Doses, check-ins, exames e ajustes serão apagados deste aparelho. Não dá para desfazer. Se quiser, exporte uma cópia antes.', eraseConfirm: 'Apagar tudo',
    restoreTitle: 'Restaurar cópia', restoreText: 'Esta cópia tem {a} doses, {b} exames e {c} check-ins. Os dados atuais deste aparelho serão substituídos.', restoreConfirm: 'Restaurar',
    exportedOk: 'Cópia baixada', restoredOk: 'Cópia restaurada', badBackup: 'Esse arquivo não é uma cópia do T-Track.',
    aboutBody1: 'O T-Track mostra uma estimativa da sua curva a partir das doses que você registra. Não é medição.',
    aboutBody2: 'O app não recomenda dose, não faz diagnóstico e não substitui seu médico. A dose vem sempre da sua receita.',
    aboutBody3: 'A curva usa um modelo simples, com a meia-vida média de cada éster. Quando há um exame registrado, ela é ajustada ao resultado mais recente. Sem exame, aparece em % do pico.',
    aboutBody4: 'Seus dados ficam só neste aparelho. Os avisos, quando ligados, guardam no servidor apenas o horário, os dias e o idioma.',
    editDose: 'Editar dose', status: 'Situação', editExam: 'Editar exame', newExam: 'Novo exame', examDate: 'Data da coleta', refMin: 'Referência de', refMax: 'Referência até',
    labRefHint: 'Preencha só o que veio no seu exame. A referência é a do seu laboratório.', needDate: 'Escolha a data.', needResult: 'Preencha ao menos um resultado.',
    saved: 'Salvo', deleted: 'Apagado', needConcDose: 'Preencha a concentração e a dose da receita.', needDays: 'Escolha ao menos um dia.',
    pushOff: 'Os avisos ainda não estão disponíveis nesta versão.', pushIosInstall: 'No iPhone, os avisos só funcionam com o app instalado. Toque em Compartilhar, depois em Adicionar à Tela de Início, abra o T-Track por lá e volte aqui.',
    pushUnsupported: 'Este navegador não permite avisos.', pushDenied: 'As notificações estão bloqueadas. Libere nos Ajustes do aparelho.', pushInfo: 'Receba um aviso no horário da dose, mesmo com o app fechado.',
    pushEditHint: 'Para mudar os dias, edite o protocolo em Você.', pushDisable: 'Desativar avisos', pushEnable: 'Ativar avisos', pushPrivacy: 'O servidor guarda só o horário, os dias e o idioma. Nada sobre sua saúde.',
    pushOnOk: 'Avisos ativados', pushFail: 'Não deu para ativar os avisos agora.',
  },
  en: {
    tabToday: 'Today', tabDoses: 'Doses', tabExams: 'Labs', tabYou: 'You',
    yourProfile: 'Your profile', levelToday: 'Estimated level today', noDoseYet: 'Log your first dose', ofPeak: '% of peak',
    st_rising: 'Rising', st_peak: 'At peak', st_falling: 'Falling', st_valley: 'Nearing the trough',
    peakOn: 'peak {when}', valleyOn: 'trough {when}',
    curveAria: 'Estimated curve for the last 7 days and the next 7, with today marked',
    minus7: '−7 days', plus7: '+7 days', today: 'Today', yesterday: 'yesterday', tomorrow: 'tomorrow', todayLow: 'today',
    disclaimerCal: 'Estimated level, adjusted to your {date} lab result. Not a measurement. Talk to your doctor.',
    disclaimerRel: 'Estimated level, as % of your peak. Add a lab result to see the number. Not a measurement. Talk to your doctor.',
    emptyCurve: 'Log your first injection to see your curve.', logFirst: 'Log a dose',
    doseTime: 'Dose time', tapToLog: 'tap to log', doseLate: 'Dose overdue', doseToday: 'Dose today', nextDose: 'Next dose: {when}',
    bloodTest: 'Blood test', examNow: 'Time to draw', inDays: 'In {n} days', inWeeks: 'In {n} weeks', collectAtValley: 'draw at the trough', examFirst: 'Add your first lab result',
    m_energy: 'Energy', m_libido: 'Libido', m_mood: 'Mood', m_sleep: 'Sleep', noteOf: 'score {n} of 5',
    yourCurve: 'Your curve', estimate: 'Estimate', nextSteps: 'Next up', howAreYou: 'How are you?', tenSeconds: '10 seconds', savedToday: 'Saved today',
    yourPattern: 'Your pattern', valley: 'Trough', peak: 'Peak',
    patternFlat: 'So far your scores barely change between trough days and peak days.',
    patternHigherPeak: 'Your {m} score averages {p} on peak days and {v} on trough days.',
    patternHigherValley: 'Your {m} score averages {v} on trough days and {p} on peak days.',
    patternCaution: 'Based on {a} trough days and {b} peak days. This is a pattern in your own entries, not a diagnosis. Talk to your doctor.',
    patternNeedMore: 'Not enough trough or peak days to compare yet. Keep checking in.',
    patternTeaser: 'Check in for 14 days to see your pattern.',
    register: 'Log', noProtocol: 'Set up your protocol in You.', dosesOf: '{a} of {b} doses', streakLabel: 'doses in a row on time', onTime: 'on time', daysToNext: 'days to the next',
    calendar: 'Calendar', prevMonth: 'Previous month', nextMonth: 'Next month', applied: 'Taken', skipped: 'Skipped', planned: 'Planned',
    history: 'History', seeAll: 'See all ({n})', noHistory: 'No doses logged yet.', appliedU: 'Taken', skippedU: 'Skipped', lateU: 'Late', skippedNote: 'Dose skipped', siteUnknown: 'Site not set',
    lateHm: '{h}h{m} late', lateM: '{m} min late',
    examShort: 'Labs', nextCollect: 'Next draw: {d}', collectHint: 'Draw in the morning, before your dose. That is the trough of your curve.', everyWeeks: 'every {n} weeks', examEvery: 'Lab reminder',
    noExamYet: 'No lab results yet', noExamHint: 'After your first result, the app tells you when to repeat it.',
    totalT: 'Total testosterone', unit_ng: 'ng/dL', unit_nmol: 'nmol/L', onDate: 'on {d}', inRange: 'inside the agreed range', belowRange: 'below the agreed range', aboveRange: 'above the agreed range',
    doctorRange: 'YOUR DOCTOR\'S RANGE', yourBaselineShort: 'YOUR BASELINE', examChartAria: 'Chart of total testosterone over time',
    mk_total: 'Total testosterone', mk_free: 'Free testosterone', mk_e2: 'Estradiol', mk_hct: 'Hematocrit', mk_psa: 'PSA',
    mk_total_s: 'Total T', mk_free_s: 'Free T', mk_e2_s: 'E2', mk_hct_s: 'Hct', mk_psa_s: 'PSA',
    refRange: '{a}–{b}', refUpTo: 'up to {b}', refFrom: 'from {a}', refLabel: 'Reference:', sinceLast: 'since last', same: 'same',
    lastExam: 'Latest labs · {d}', onlyTotal: 'Only total testosterone was logged for this draw.', allResults: 'All results',
    noExamsText: 'Add a lab result so the app can adjust your curve and show your number.', addFirstExam: 'Add lab result',
    refNote: 'Ranges are from your own lab. Talk to your doctor about any result.', result: 'Result',
    you: 'You', trackedWeeks: '{n} wk tracked', startTracking: 'Start by logging your first dose', yourBaseline: 'Your baseline', edit: 'Edit',
    unitBefore: '{u} before TRT', agreedRange: 'range agreed with your doctor', yourProtocol: 'Your protocol', settings: 'Settings',
    medication: 'Medication', concentration: 'Concentration', dose: 'Dose', frequency: 'Frequency', routeTime: 'Route and time', route: 'Route', route_im: 'Intramuscular', route_sc: 'Subcutaneous',
    doctorReport: 'Report for your doctor', reminders: 'Reminders', on: 'On', off: 'Off', language: 'Language', units: 'Units', yourName: 'Your name', optional: 'Optional',
    backup: 'Backup', about: 'About', demoNote: 'Demo mode: sample data.', notAdvice: 'T-Track does not recommend doses or diagnose. Follow your doctor\'s guidance.',
    f_weekly: 'Once a week', f_nweek: '{n}x a week', f_daily: 'Every day', f_eod: 'Every other day', f_everyN: 'Every {n} days',
    ester_cypionate: 'Testosterone cypionate', ester_enanthate: 'Testosterone enanthate', ester_propionate: 'Testosterone propionate', ester_undecanoate: 'Testosterone undecanoate', ester_other: 'Other', ester_other_h: 'Other ({n} day half-life)',
    suggested: 'Suggested', neverUsed: 'never used', daysAgo: '{n} days ago', whereInject: 'Where to inject', syringeOf: '{n} mL syringe', allSites: 'Show all sites', fewerSites: 'Show fewer sites',
    date: 'Date', time: 'Time', doseMgOnce: 'Dose for this injection (mg)', applied_btn: 'Done', skipThis: 'Skip this one', otherDateDose: 'Other date or dose', lessOptions: 'Hide options',
    notAdviceDose: 'The app does not recommend doses. Follow your doctor\'s guidance.', dosesInMonth: '{a} / {b} doses this month', close: 'Close', loggedOk: 'Dose logged', skippedOk: 'Dose marked as skipped',
    reportTitle: 'Report for your doctor', period: 'Period', lastWeeks: 'Last {n} weeks', allTime: 'All time', printSave: 'Print or PDF',
    estimatedCurve: 'Estimated curve', curveReportKey: 'Solid line: past. Dotted: forecast.', checkinAvg: 'Check-ins (average of scores 1 to 5)', days: 'Days', valleyVsPeak: 'Trough days and peak days',
    noCheckins: 'No check-ins in this period.', dosesTitle: 'Doses', repDoses: 'Taken: {a} · Skipped: {b}', onTimePct: '{n}% on time', site: 'Site',
    reportDisclaimer: 'Level estimated by a simple model. Not a measurement. The app does not recommend doses or diagnose.',
    onb1Title: 'Dose, energy, libido, sleep and labs. All measured in one app.', onb1Sub: 'T-Track brings together everything testosterone affects and maps your estimated level between doses. You stop guessing and start adjusting.', start: 'Get started',
    q1T: 'Which testosterone do you use?', q1S: 'It is the name on the box. You can change it later.',
    b_deposteron: 'Cypionate', b_deposteron_s: 'Depo-Testosterone and generics', b_durateston: 'Sustanon 250', b_durateston_s: 'Blend of 4 testosterone esters',
    b_nebido: 'Nebido / Aveed', b_nebido_s: 'Testosterone undecanoate', b_enanthate: 'Enanthate', b_enanthate_s: 'Testosterone enanthate',
    b_unsure: 'Not sure', b_unsure_s: 'We start with the most common one and you check later',
    q2T: 'How often do you inject?', q2S: 'As written in your prescription.',
    fq_weekly: 'Once a week', fq_twice: 'Twice a week', fq_n10: 'Every 10 days', fq_n14: 'Every 2 weeks', fq_n84: 'Every 12 weeks', fq_other: 'Another interval',
    q3T: 'When was your last injection?', q3S: 'Your curve starts from it.',
    lp_today: 'Today', lp_yesterday: 'Yesterday', lp_other: 'Another date',
    needEvery: 'Enter how many days between injections.', checkBox: 'Check the name on the box and change it in You if needed.',
    howMuchMl: 'How much is in the syringe?', howMuchMlHint: 'Just this once. Next time it is filled in.', needMl: 'Enter how many mL you injected.',
    ester_blend: 'Blend of 4 esters (Sustanon)', onb1Note: 'Your data stays on this device.',
    onb2Title: 'Your protocol', onb2Sub: 'Copy it from your prescription. You can change it later.', halfLifeDays: 'Half-life (days)', doseRx: 'Prescribed dose', inSyringe: 'In a 1 mL syringe',
    f_m_weekly: 'Once a week', f_m_twice: 'Twice a week', f_m_custom: 'Fixed days', f_m_eod: 'Every other day', f_m_daily: 'Daily', f_m_everyN: 'Every N days', everyNDays: 'Every how many days',
    continue: 'Continue', back: 'Back', onb3Title: 'When do you inject?', onb3Sub: 'Your reminder arrives at the time you choose.', reminderTime: 'Time', tapToChange: 'Tap to change',
    lastDose: 'Last injection', noLast: 'I have not injected yet', haveLast: 'Enter my last injection', noLastInfo: 'No problem. Your curve starts at the first dose you log.',
    eveBefore: 'Also remind me the evening before', freshStart: 'This is my first injection (no earlier doses)',
    everyInfo: 'The injection repeats every {n} days, counted from the last one.', everyDayInfo: 'The injection is every day.',
    onb4Title: 'Your baseline', onb4Sub: 'Your starting point. Every new result is compared with it, not with other men\'s averages. You can skip this.',
    totalBefore: 'Total testosterone before TRT', from: 'from', to: 'to', seeCurve: 'See my curve', dontKnow: 'Not sure, I\'ll fill it in later',
    save: 'Save', cancel: 'Cancel', delete: 'Delete', unitInfo: 'Changes how numbers are shown. 1 nmol/L = 28.84 ng/dL.',
    backupInfo: 'Your data stays on this device. Download a copy from time to time and keep it wherever you like.', exportBtn: 'Export backup', restoreBtn: 'Restore backup', eraseBtn: 'Erase everything',
    eraseTitle: 'Erase everything?', eraseText: 'Doses, check-ins, labs and settings will be erased from this device. This cannot be undone. Export a backup first if you want one.', eraseConfirm: 'Erase everything',
    restoreTitle: 'Restore backup', restoreText: 'This backup has {a} doses, {b} lab results and {c} check-ins. The data now on this device will be replaced.', restoreConfirm: 'Restore',
    exportedOk: 'Backup downloaded', restoredOk: 'Backup restored', badBackup: 'That file is not a T-Track backup.',
    aboutBody1: 'T-Track shows an estimate of your curve based on the doses you log. It is not a measurement.',
    aboutBody2: 'The app does not recommend doses, does not diagnose and does not replace your doctor. The dose always comes from your prescription.',
    aboutBody3: 'The curve uses a simple model with the average half-life of each ester. When a lab result is logged, it is scaled to the most recent one. Without a lab result, it shows as % of peak.',
    aboutBody4: 'Your data stays on this device. When reminders are on, the server keeps only the time, the days and the language.',
    editDose: 'Edit dose', status: 'Status', editExam: 'Edit lab result', newExam: 'New lab result', examDate: 'Draw date', refMin: 'Reference from', refMax: 'Reference to',
    labRefHint: 'Fill in only what is on your lab report. The reference range is your lab\'s.', needDate: 'Pick a date.', needResult: 'Fill in at least one result.',
    saved: 'Saved', deleted: 'Deleted', needConcDose: 'Fill in the concentration and the prescribed dose.', needDays: 'Pick at least one day.',
    pushOff: 'Reminders are not available in this version yet.', pushIosInstall: 'On iPhone, reminders only work with the app installed. Tap Share, then Add to Home Screen, open T-Track from there and come back here.',
    pushUnsupported: 'This browser does not support reminders.', pushDenied: 'Notifications are blocked. Allow them in your device settings.', pushInfo: 'Get a reminder at dose time, even when the app is closed.',
    pushEditHint: 'To change the days, edit your protocol in You.', pushDisable: 'Turn off reminders', pushEnable: 'Turn on reminders', pushPrivacy: 'The server keeps only the time, the days and the language. Nothing about your health.',
    pushOnOk: 'Reminders on', pushFail: 'Could not turn on reminders right now.',
  },
};

export function t(key, p) {
  let s = DICT[LANG][key];
  if (s == null) s = DICT.pt[key];
  if (s == null) return key;
  if (p) s = s.replace(/\{(\w+)\}/g, (_, k) => (p[k] != null ? p[k] : ''));
  return s;
}

const loc = () => (LANG === 'pt' ? 'pt-BR' : 'en-US');
export function fmtNum(v, d = 1, fixed = false) {
  if (v == null || isNaN(v)) return '–';
  return new Intl.NumberFormat(loc(), { maximumFractionDigits: d, minimumFractionDigits: fixed ? d : 0 }).format(v);
}
// aceita vírgula ou ponto; vazio = null
export function parseNum(s) {
  if (s == null) return null;
  const x = String(s).trim().replace(/\s/g, '').replace(',', '.');
  if (x === '') return null;
  const n = Number(x);
  return isFinite(n) ? n : null;
}
// valor em ng/dL -> texto na unidade escolhida
export function fmtLevel(ng, unit, withUnit) {
  if (ng == null) return '–';
  const v = unit === 'nmol' ? ng / 28.84 : ng;
  const s = unit === 'nmol' ? fmtNum(v, 1) : fmtNum(Math.round(v), 0);
  return withUnit ? s + ' ' + t('unit_' + unit) : s;
}

const WD = {
  pt: { long: ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], short: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], ini: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] },
  en: { long: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], short: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ini: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] },
};
const MO = {
  pt: { long: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], short: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] },
  en: { long: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], short: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] },
};
export const weekdayName = (ms, short) => WD[LANG][short ? 'short' : 'long'][new Date(ms).getDay()];
export const weekdayInitial = (i) => WD[LANG].ini[i];
export const monthName = (i) => MO[LANG].long[i];
export const monthShort = (i) => MO[LANG].short[i];

export function dateShort(ms, forceYear) {
  const d = new Date(ms);
  const y = forceYear || d.getFullYear() !== new Date().getFullYear() ? (LANG === 'pt' ? ' ' : ', ') + d.getFullYear() : '';
  return LANG === 'pt' ? `${d.getDate()} ${MO.pt.short[d.getMonth()]}${y}` : `${MO.en.short[d.getMonth()]} ${d.getDate()}${y}`;
}
export function dateLong(ms) {
  const d = new Date(ms);
  return LANG === 'pt' ? `${WD.pt.long[d.getDay()]}, ${d.getDate()} ${MO.pt.short[d.getMonth()]}` : `${WD.en.short[d.getDay()]}, ${MO.en.short[d.getMonth()]} ${d.getDate()}`;
}
export function dayWord(ms) {
  const a = new Date(ms); a.setHours(0, 0, 0, 0);
  const b = new Date(); b.setHours(0, 0, 0, 0);
  const diff = Math.round((a - b) / 86400000);
  if (diff === 0) return t('todayLow');
  if (diff === 1) return t('tomorrow');
  return weekdayName(ms);
}
export function fmtTime(ms) {
  return new Intl.DateTimeFormat(loc(), { hour: '2-digit', minute: '2-digit', hour12: LANG === 'en' }).format(new Date(ms));
}

const SITE = {
  pt: { abd_l: ['Abdômen esquerdo', 'abdômen esq.'], abd_r: ['Abdômen direito', 'abdômen dir.'], thigh_l: ['Coxa esquerda', 'coxa esq.'], thigh_r: ['Coxa direita', 'coxa dir.'], glute_l: ['Glúteo esquerdo', 'glúteo esq.'], glute_r: ['Glúteo direito', 'glúteo dir.'], delt_l: ['Deltoide esquerdo', 'deltoide esq.'], delt_r: ['Deltoide direito', 'deltoide dir.'] },
  en: { abd_l: ['Left abdomen', 'L abdomen'], abd_r: ['Right abdomen', 'R abdomen'], thigh_l: ['Left thigh', 'L thigh'], thigh_r: ['Right thigh', 'R thigh'], glute_l: ['Left glute', 'L glute'], glute_r: ['Right glute', 'R glute'], delt_l: ['Left deltoid', 'L deltoid'], delt_r: ['Right deltoid', 'R deltoid'] },
};
export const siteLong = (s) => (SITE[LANG][s] || [s, s])[0];
export const siteShort = (s) => (SITE[LANG][s] || [s, s])[1];
