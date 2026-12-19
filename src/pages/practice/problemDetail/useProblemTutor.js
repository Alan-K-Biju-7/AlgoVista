import { useState } from 'react';
import { judgeOptions, visibleCases } from '../judge/judgeSuite';
import { buildTutorTurnRequest } from '../tutor/tutorRequestAdapter';
import { createClientTutorFallback, shouldUseClientTutorFallback } from '../tutor/clientTutorFallback';
import { createAuthRequiredError } from '../../../context/AuthContext';

// Everything the problem page needs to talk to the personal tutor.
export function useProblemTutor({ auth, problem, code, language, results, failingHiddenCase, judgeSuite }) {
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorMode, setTutorMode] = useState('socratic');
  const [tutorStarterQuestion, setTutorStarterQuestion] = useState('');

  const openTutor = (nextMode = 'socratic', starterQuestion = '') => {
    setTutorMode(nextMode);
    setTutorStarterQuestion(starterQuestion);
    setTutorOpen(true);
  };

  // The failing case of the last run, traced against the reference, as one
  // sentence for the tutor (sent only when the learner leaves it switched on).
  const diagnoseCurrentFailure = async () => {
    if (!Array.isArray(results)) return null;
    const failedAt = results.findIndex((r) => r && !r.passed && !r.performance);
    if (failedAt < 0) return null;
    const testCase = results[failedAt].hidden
      ? failingHiddenCase
      : visibleCases(problem, judgeSuite)[failedAt];
    if (!testCase) return null;
    const { diagnoseFailure } = await import('../trace/traceDiagnosis');
    return diagnoseFailure({ problem, code, language, testCase, judgeOptions: judgeOptions(judgeSuite) });
  };

  const askContextualTutor = async (payload) => {
    if (!auth?.isAuthenticated || typeof auth.askTutor !== 'function') {
      throw createAuthRequiredError('the personal tutor');
    }

    try {
      const response = await auth.askTutor(
        buildTutorTurnRequest(payload),
        { signal: payload.signal }
      );
      return response?.tutor ? response : createClientTutorFallback(payload);
    } catch (error) {
      if (shouldUseClientTutorFallback(error)) return createClientTutorFallback(payload);
      throw error;
    }
  };

  return {
    tutorOpen, setTutorOpen, tutorMode, setTutorMode, tutorStarterQuestion,
    openTutor, diagnoseCurrentFailure, askContextualTutor,
  };
}
