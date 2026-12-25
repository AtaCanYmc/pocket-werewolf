import { useEffect, useState } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { nightFeedback } from '@/utils/nightFeedback';
import { Player } from '@/types/game';
import { Choice, Lines } from '@/woodcut/Lines';

interface MathQuestion {
  questionText: string;
  correctAnswer: number;
  options: number[];
}

/**
 * Generates an intermediate level arithmetic question with plausible multiple-choice options.
 */
function generateQuestion(optionCount: number): MathQuestion {
  const operations = ['+', '-', '*', '/'] as const;
  const op = operations[Math.floor(Math.random() * operations.length)];

  let a = 0;
  let b = 0;
  let correctAnswer = 0;
  let questionText = '';

  switch (op) {
    case '+': {
      a = Math.floor(Math.random() * 60) + 15; // 15 to 74
      b = Math.floor(Math.random() * 60) + 15; // 15 to 74
      correctAnswer = a + b;
      questionText = `${a} + ${b}`;
      break;
    }
    case '-': {
      a = Math.floor(Math.random() * 80) + 35; // 35 to 114
      b = Math.floor(Math.random() * (a - 10)) + 10;
      correctAnswer = a - b;
      questionText = `${a} - ${b}`;
      break;
    }
    case '*': {
      a = Math.floor(Math.random() * 12) + 6; // 6 to 17
      b = Math.floor(Math.random() * 14) + 4; // 4 to 17
      correctAnswer = a * b;
      questionText = `${a} × ${b}`;
      break;
    }
    case '/': {
      b = Math.floor(Math.random() * 8) + 3; // 3 to 10
      correctAnswer = Math.floor(Math.random() * 15) + 4; // 4 to 18
      a = b * correctAnswer;
      questionText = `${a} ÷ ${b}`;
      break;
    }
  }

  // Generate plausible distractors
  const distractors = new Set<number>();
  distractors.add(correctAnswer);

  const deltas = [-10, 10, -2, 2, -1, 1, -5, 5, -20, 20, -3, 3];
  // Shuffle deltas
  const shuffledDeltas = [...deltas].sort(() => Math.random() - 0.5);

  for (const delta of shuffledDeltas) {
    const candidate = correctAnswer + delta;
    if (candidate > 0 && candidate !== correctAnswer) {
      distractors.add(candidate);
    }
    if (distractors.size >= optionCount) break;
  }

  // A large village needs more
  let offset = 21;
  while (distractors.size < optionCount) {
    distractors.add(correctAnswer + offset);
    offset++;
  }

  const options = Array.from(distractors).sort(() => Math.random() - 0.5);

  return { questionText, correctAnswer, options };
}

/**
 * Sums for those who sleep. Their lines carry the same heads as the lines of those who are
 * awake, and as many of them, so that a glance at the phone does not tell who has a task.
 */
export default function DreamMathMinigame({ sleepers }: { sleepers: Player[] }) {
  const { t } = useTranslation();
  const optionCount = Math.max(2, sleepers.length);
  const [question, setQuestion] = useState<MathQuestion>(() => generateQuestion(optionCount));
  const [score, setScore] = useState<number>(0);
  const [selected, setSelected] = useState<number | null>(null);

  const next = () => {
    setQuestion(generateQuestion(optionCount));
    setSelected(null);
  };
  // The answer stays marked for a moment, unless the night ends first
  useEffect(() => {
    if (selected === null) return;
    const timer = setTimeout(() => {
      setQuestion(generateQuestion(optionCount));
      setSelected(null);
    }, 450);
    return () => clearTimeout(timer);
  }, [selected, optionCount]);
  const choose = (option: number) => {
    if (selected !== null) return;
    nightFeedback();
    setSelected(option);
    if (option === question.correctAnswer) setScore(prev => prev + 1);
  };

  return (
    <>
      <p className="woodcut-ask">{t('night.dreamAsk', { sum: question.questionText })}</p>
      <Lines count={question.options.length + 1} label={question.questionText}>
        {question.options.map((option, i) => (
          <Choice key={option} head={sleepers[i]} label={String(option)} isChosen={selected === option} onChoose={() => choose(option)} />
        ))}
        <Choice
          label={t('night.dreamSkip')}
          isChosen={false}
          onChoose={() => {
            if (selected !== null) return;
            nightFeedback();
            next();
          }}
        />
      </Lines>
      <p className="woodcut-hint">{t('night.dreamHint', { score })}</p>
    </>
  );
}
