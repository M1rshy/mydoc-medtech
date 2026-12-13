import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@react-native-vector-icons/feather';
import type { Role } from './demo';
import { FeedbackButton, MotionSection } from './Motion';
import { color } from './theme';
import { ActionButton, typography } from './ui';

export type HelpDestination = 'visits' | 'record' | 'finance' | 'schedule';

type HelpTopic = {
  id: string;
  question: string;
  answer: string;
  action?: { label: string; target: HelpDestination };
};

const topics: Record<Role, readonly HelpTopic[]> = {
  patient: [
    {
      id: 'clinics',
      question: 'Как выбрать клинику?',
      answer: 'Нажмите на строку с меткой карты. Выбор общий для главной, визитов и медкарты. Чтобы снова видеть все результаты, выберите «Все клиники».',
    },
    {
      id: 'calendar',
      question: 'Как получить напоминание?',
      answer: 'Откройте «Приёмы», включите напоминания и добавьте событие в календарь. Проверьте время в редакторе телефона. После переноса или отмены поправьте событие вручную.',
      action: { label: 'К приёмам', target: 'visits' },
    },
    {
      id: 'visits',
      question: 'Как перенести или отменить запись?',
      answer: 'Откройте «Приёмы» и выберите действие под предстоящим приёмом. При переносе старая запись сохраняется до подтверждения нового времени.',
      action: { label: 'К моим визитам', target: 'visits' },
    },
    {
      id: 'favorites',
      question: 'Как вернуться к своему врачу?',
      answer: 'Нажмите на звезду в списке врачей и включите «Избранные». В истории приёмов можно сразу нажать «Записаться повторно».',
    },
    {
      id: 'results',
      question: 'Где анализы и заключения?',
      answer: 'В «Медкарте» выберите нужный раздел и филиал. Готовое заключение становится доступно после публикации врачом.',
      action: { label: 'Открыть медкарту', target: 'record' },
    },
    {
      id: 'files',
      question: 'Как сохранить документ?',
      answer: 'Откройте карточку анализа или документа и нажмите «Сохранить файл». На телефоне откроется системное меню, в браузере начнётся загрузка.',
    },
    {
      id: 'payments',
      question: 'Где платежи и бонусы?',
      answer: 'В профиле откройте «Платежи и бонусы». При смене филиала меняются его баланс и история. В демо доступны примеры платежей и начислений.',
      action: { label: 'Открыть платежи и бонусы', target: 'finance' },
    },
  ],
  doctor: [
    {
      id: 'schedule',
      question: 'Как найти приём на нужный день?',
      answer: 'В расписании вашего филиала выберите дату. Фильтр «В работе» оставит предстоящие и начатые визиты, «Черновики» покажет незавершённые протоколы.',
      action: { label: 'К расписанию', target: 'schedule' },
    },
    {
      id: 'changes',
      question: 'Как узнать о переносе или отмене?',
      answer: 'Колокольчик в расписании открывает ваши уведомления. У перенесённого визита указано новое время. В отменённую запись войти нельзя.',
    },
    {
      id: 'access',
      question: 'Почему расписание другого филиала закрыто?',
      answer: 'Врач видит свои приёмы в выбранном филиале. Данияр Омаров работает в двух клиниках и может переключаться между ними над расписанием. Остальным доступен один филиал.',
    },
    {
      id: 'patient',
      question: 'Где история и файлы пациента?',
      answer: 'Откройте протокол приёма в расписании. Ниже формы находятся история, анализы и документы пациента в доступном филиале.',
    },
    {
      id: 'publish',
      question: 'Когда пациент увидит заключение?',
      answer: 'Черновик сохраняется на устройстве. Нажмите «Проверить заключение» и проверьте текст. Только после публикации он появится в медкарте пациента.',
    },
  ],
};

export function Help({ role, open, back }: { role: Role; open: (target: HelpDestination) => void; back: () => void }) {
  const [expandedId, setExpandedId] = useState<string>();
  return (
    <>
      <Text style={typography.title} accessibilityRole="header">Помощь</Text>
      <View style={styles.topics}>
        {topics[role].map(topic => {
          const expanded = expandedId === topic.id;
          const action = topic.action;
          return (
            <View key={topic.id} style={styles.topic}>
              <FeedbackButton
                accessibilityRole="button"
                accessibilityLabel={topic.question}
                accessibilityState={{ expanded }}
                aria-expanded={expanded}
                onPress={() => setExpandedId(expanded ? undefined : topic.id)}
                style={styles.question}
              >
                <Text style={[typography.label, styles.questionText]}>{topic.question}</Text>
                <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={19} color={color.accent} accessible={false} />
              </FeedbackButton>
              {expanded && (
                <MotionSection style={styles.answer}>
                  <Text style={typography.body}>{topic.answer}</Text>
                  {action && (
                    <ActionButton label={action.label} variant="secondary" onPress={() => open(action.target)} />
                  )}
                </MotionSection>
              )}
            </View>
          );
        })}
      </View>
      <ActionButton label="Назад" variant="secondary" onPress={back} />
    </>
  );
}

const styles = StyleSheet.create({
  topics: { gap: 9 },
  topic: { borderRadius: 14, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, overflow: 'hidden' },
  question: {
    minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 12, paddingVertical: 14, paddingHorizontal: 15,
  },
  questionText: { flex: 1 },
  answer: { paddingHorizontal: 15, paddingBottom: 15, gap: 10 },
});
