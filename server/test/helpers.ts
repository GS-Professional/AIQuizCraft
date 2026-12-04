import type { Quiz } from '@quizcraft/shared';

export function makeQuiz(questionCount = 3, timeLimitSec = 10): Quiz {
  const now = new Date().toISOString();
  return {
    id: 'quiz-1',
    title: 'Test Quiz',
    topic: 'Testing',
    description: '',
    difficulty: 'easy',
    source: 'manual',
    createdAt: now,
    updatedAt: now,
    questions: Array.from({ length: questionCount }, (_, i) => ({
      id: `q${i}`,
      type: 'mcq' as const,
      text: `Question ${i + 1}?`,
      options: ['A', 'B', 'C', 'D'],
      correctIndex: i % 4,
      explanation: `Because ${i}`,
      timeLimitSec,
    })),
  };
}
