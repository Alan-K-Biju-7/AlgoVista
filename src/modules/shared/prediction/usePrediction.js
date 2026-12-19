import { useCallback, useState } from 'react';

const STORAGE_KEY = 'algovista.predict.v1';

function readStored() {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeStored(value) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Prediction still works for this visit without storage.
  }
}

/**
 * "Predict before you see" for step-by-step simulators.
 *
 *   const prediction = usePrediction('bubble-sort');
 *   <button onClick={() => prediction.guard(questionForNextStep(), performStep)}>Step</button>
 *   <PredictionPanel prediction={prediction} />
 *
 * A question is { prompt, options: [{ key, label }], answer, explain? }, built
 * from the state before the step. guard() runs the step straight away when
 * predict mode is off or there is nothing to ask; otherwise it holds the step
 * until the learner answers, scores the answer, then runs the step so they
 * see whether they were right.
 */
export function usePrediction(simulatorId) {
  const [enabled, setEnabledState] = useState(() => Boolean(readStored().enabled));
  const [pending, setPending] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [score, setScore] = useState(() => {
    const stored = readStored().scores?.[simulatorId];
    return {
      right: Math.max(0, Number(stored?.right) || 0),
      total: Math.max(0, Number(stored?.total) || 0),
      streak: 0,
    };
  });

  const setEnabled = useCallback((value) => {
    setEnabledState(value);
    setPending(null);
    setFeedback(null);
    writeStored({ ...readStored(), enabled: value });
  }, []);

  const guard = useCallback((question, run) => {
    if (!enabled || !question || !question.options?.length) {
      setFeedback(null);
      run();
      return;
    }
    setFeedback(null);
    setPending({ question, run });
  }, [enabled]);

  const answer = useCallback((key) => {
    if (!pending) return;
    const { question, run } = pending;
    const correct = key === question.answer;
    setScore((prev) => {
      const next = {
        right: prev.right + (correct ? 1 : 0),
        total: prev.total + 1,
        streak: correct ? prev.streak + 1 : 0,
      };
      const stored = readStored();
      writeStored({
        ...stored,
        scores: { ...(stored.scores || {}), [simulatorId]: { right: next.right, total: next.total } },
      });
      return next;
    });
    const chosen = question.options.find((o) => o.key === key)?.label;
    const right = question.options.find((o) => o.key === question.answer)?.label;
    setFeedback({ correct, chosen, right, explain: question.explain || '' });
    setPending(null);
    run();
  }, [pending, simulatorId]);

  const skip = useCallback(() => {
    if (!pending) return;
    const { run } = pending;
    setPending(null);
    setFeedback(null);
    run();
  }, [pending]);

  return { enabled, setEnabled, pending, feedback, score, guard, answer, skip, simulatorId };
}

export default usePrediction;
