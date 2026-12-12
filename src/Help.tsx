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
      id: 'visits',
      question: 'Как перенести или отменить запись?',
      answer: 'Откройте «Визиты» и выберите действие под предстоящим приёмом. При переносе старая запись сохраняется до подтверждения нового времени.',
      action: { label: 'К моим визитам', target: 'visits' },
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
      answer: 'Выберите филиал и дату в расписании. Запланированные и начатые приёмы идут перед завершёнными.',
      action: { label: 'К расписанию', target: 'schedule' },
    },
    {
      id: 'access',
      question: 'Почему расписание другого филиала закрыто?',
      answer: 'Демоврач видит назначенные ему визиты и документы их филиала. Чтобы открыть другой кабинет, выберите «Сменить врача» на экране расписания.',
    },
    {
      id: 'patient',
      question: 'Где история и файлы пациента?',
      answer: 'Откройте протокол приёма в расписании. Ниже формы находятся история, анализы и документы пациента в доступном филиале.',
    },
    {
      id: 'publish',
      question: 'Когда пациент увидит заключение?',
      answer: 'Черновик можно сохранить, пока приём в работе. После публикации пациент увидит готовое заключение в своей медкарте.',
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
