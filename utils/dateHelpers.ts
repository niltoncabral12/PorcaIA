
import { addDays, format, parseISO, getDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';

/**
 * LÓGICA PROGENE RIGOROSA: 
 * 1. Protocolo Hormonal (18 dias)
 * 2. Preparação Calor (5 dias)
 * 3. Total Mínimo: 23 dias (D0 a D23 inclusivo, ou seja, startDate + 22 dias)
 * 4. FATOR CRÍTICO: Inseminação deve ocorrer APENAS na quinta-feira.
 */
export const calculateInseminationDate = (startDate: Date): Date => {
  // O "Dia 23" do ciclo é startDate + 22 dias se contarmos startDate como Dia 1
  const minEligibleDate = addDays(startDate, 22);
  const dayOfWeek = getDay(minEligibleDate); // 0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui...

  // LÓGICA ATUALIZADA: Inseminação deve ocorrer APENAS na quinta-feira.
  // Se for quinta-feira e atingiu os 23 dias inclusivos, ok.
  // Se não for quinta-feira, pulamos para a PRÓXIMA quinta-feira.
  // dias para chegar na quinta (4)
  const daysToThursday = (4 - dayOfWeek + 7) % 7;

  return addDays(minEligibleDate, daysToThursday);
};

/**
 * LÓGICA PROGENE: O protocolo hormonal dura exatamente 18 dias.
 * Se inicia no Dia 1, termina no Dia 18.
 */
export const calculateEndHormoneDate = (startDate: Date): Date => {
  return addDays(startDate, 17);
};

/**
 * Calcula a data de parto baseada nos dias de gestação configurados.
 */
export const calculateDueDate = (inseminationDate: Date, gestationDays: number = 114): Date => {
  return addDays(inseminationDate, gestationDays);
};

/**
 * Retorna o dia da semana ideal para começar o protocolo (0-6),
 * para que a inseminação caia exatamente numa quinta-feira no Dia 23 do ciclo.
 * 22 dias de distância (D1 ao D23). 22 % 7 = 1 dia de desvio.
 * Se queremos que caia na Quinta (4), o início deve ser 4 - 1 = Quarta (3).
 */
export const getIdealStartDay = (): number => {
  return 3; // Quarta-feira é o novo dia Progene ideal
};

/**
 * Retorna o nome do dia da semana.
 */
export const getDayName = (dayIndex: number): string => {
  const days = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  return days[dayIndex];
};

/**
 * Retorna a próxima data ideal para começar o protocolo (Quarta-feira).
 */
export const getNextIdealStartDate = (date: Date): Date => {
  const idealDay = getIdealStartDay();
  const currentDay = getDay(date);
  const daysToAdd = (idealDay - currentDay + 7) % 7;
  // Se já for quarta mas queremos a próxima real pra evitar confusão imediata
  return addDays(date, daysToAdd === 0 ? 0 : daysToAdd);
};

/**
 * Formata data para exibição, tratando o fuso horário para evitar recuo de um dia.
 */
export const formatDate = (date: string | Date) => {
  if (!date) return '---';
  // Se for string yyyy-MM-dd, usamos parseISO para evitar problemas de fuso horário
  const d = typeof date === 'string' ? parseISO(date.split('T')[0]) : date;
  return format(d, 'dd/MM/yyyy', { locale: ptBR });
};

/**
 * Formata data para o valor do input HTML date.
 */
export const formatDateForInput = (date: Date) => {
  return format(date, 'yyyy-MM-dd');
};
