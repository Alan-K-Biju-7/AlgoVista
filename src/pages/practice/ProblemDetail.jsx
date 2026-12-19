import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import HintSystem from './HintSystem';
import { runTestsAsync } from './testRunner';
import { runPythonTestsAsync, warmUpPython } from './pythonRunner';
import { judgeOptions, loadJudgeSuite, visibleCases } from './judge/judgeSuite';
import { judgeCode } from './judge/runSubmission';
import { recordMistake, resolveMistakes } from './mistakeNotebook';

import TracerErrorBoundary from './tracer/TracerErrorBoundary';
import StoryModePanel from './StoryModePanel';
import ProblemVisualLab from './ProblemVisualLab';
import { buildStarterCode, getLanguage } from './languageConfig';
import ContextualPracticeTutor from './tutor';
import { useOptionalAuth } from '../../context/AuthContext';
import AuthRequired from '../../components/AuthRequired';
import { describeSuite, PREFERRED_LANGUAGE_KEY, draftKey, submissionsKey, readLocalString, readLocalJson } from './problemDetail/storage';
import { EditorModuleLoading, LearningRail, ProblemBrief } from './problemDetail/ProblemParts';
import { PracticeSessionBar, LearningScratchpad, SubmissionHistory } from './problemDetail/WorkspacePanels';
import ProblemHeader from './problemDetail/ProblemHeader';
import SolutionPanel from './problemDetail/SolutionPanel';
import { useProblemTutor } from './problemDetail/useProblemTutor';
import { FillBlankBanner, useFillBlank } from './problemDetail/useFillBlank';
import { EditorWorkspace } from './problemDetail/EditorWorkspace';

const ComplexityLab = lazy(() => import('./ComplexityLab'));

const TraceWorkbench = lazy(() => import('./trace/TraceWorkbench'));

export default function ProblemDetail({
  problem,
  topicColor,
  onBack,
  onSolved,
  onAttempted,
  isBookmarked,
  toggleBookmark,
  status = 'unsolved',
  nextProblem,
  onNextProblem,
  practiceMode = 'learn',
  onPracticeModeChange,
  practiceRecord,
  onHintViewed,
  onSolutionViewed,
  onReflect,
}) {
  const auth = useOptionalAuth();
  const accountScope = auth?.isAuthenticated
    ? String(auth.user?.id || auth.user?.email || '').trim()
    : '';
  const [language, setLanguage] = useState(() => readLocalString(PREFERRED_LANGUAGE_KEY, 'javascript'));
  const [code, setCode] = useState(() => {
    const preferred = readLocalString(PREFERRED_LANGUAGE_KEY, 'javascript');
    return practiceMode === 'review'
      ? buildStarterCode(problem.solution, preferred, problem.testCases?.[0])
      : readLocalString(draftKey(problem.id, preferred, 'main', accountScope), buildStarterCode(problem.solution, preferred, problem.testCases?.[0]));
  });
  const [results, setResults] = useState(null);
  const [judgeSuite, setJudgeSuite] = useState(null);
  const [traceRequest, setTraceRequest] = useState({ index: 0, key: 0 });
  const [failingHiddenCase, setFailingHiddenCase] = useState(null);
  const [pythonSolution, setPythonSolution] = useState('');
  const [tab, setTab] = useState(practiceMode === 'learn' ? 'story' : 'editor');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  // Help used in this sitting only; older hints must not drag every later review down.
  const sessionHelpRef = useRef({ hintDepth: 0, solutionViewed: false });
  const noteHint = (depth) => {
    sessionHelpRef.current.hintDepth = Math.max(sessionHelpRef.current.hintDepth, Number(depth) || 1);
    onHintViewed?.(depth);
  };
  const noteSolution = () => {
    sessionHelpRef.current.solutionViewed = true;
    onSolutionViewed?.();
  };
  const { blank, setBlank, startBlank } = useFillBlank({ problem, language, setCode, setResults, setTab, noteHint });
  const [timerRunning, setTimerRunning] = useState(practiceMode !== 'learn');
  const [submissions, setSubmissions] = useState(() => readLocalJson(submissionsKey(problem.id, accountScope), []));
  const [loadedAccountScope, setLoadedAccountScope] = useState(accountScope);
  const [isExecuting, setIsExecuting] = useState(false);
  const [acceptedSubmission, setAcceptedSubmission] = useState(false);
  const workspaceTabsId = useId();
  const visibleTests = visibleCases(problem, judgeSuite);
  const traceCases = failingHiddenCase ? [...visibleTests, failingHiddenCase] : visibleTests;
  const bookmarked = isBookmarked ? isBookmarked(problem.id) : false;

  const {
    tutorOpen, setTutorOpen, tutorMode, setTutorMode, tutorStarterQuestion,
    openTutor, diagnoseCurrentFailure, askContextualTutor,
  } = useProblemTutor({ auth, problem, code, language, results, failingHiddenCase, judgeSuite });

  useEffect(() => {
    if (loadedAccountScope === accountScope) return;
    const nextCode = practiceMode === 'review'
      ? buildStarterCode(problem.solution, language, problem.testCases?.[0])
      : readLocalString(
          draftKey(problem.id, language, 'main', accountScope),
          buildStarterCode(problem.solution, language, problem.testCases?.[0])
        );
    setCode(nextCode);
    setSubmissions(readLocalJson(submissionsKey(problem.id, accountScope), []));
    setResults(null);
    setAcceptedSubmission(false);
    setLoadedAccountScope(accountScope);
  }, [accountScope, language, loadedAccountScope, practiceMode, problem.id, problem.solution, problem.testCases]);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const timer = window.setInterval(() => setElapsedSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning]);

  useEffect(() => {
    if (loadedAccountScope !== accountScope) return;
    try {
      window.localStorage.setItem(
        draftKey(problem.id, language, practiceMode === 'review' ? 'review' : 'main', accountScope),
        code
      );
    } catch {
      // Draft remains available for the current session.
    }
  }, [accountScope, code, language, loadedAccountScope, practiceMode, problem.id]);

  useEffect(() => {
    setAcceptedSubmission(false);
  }, [code]);

  useEffect(() => {
    if (loadedAccountScope !== accountScope) return;
    try {
      window.localStorage.setItem(
        submissionsKey(problem.id, accountScope),
        JSON.stringify(submissions.slice(0, 20))
      );
    } catch {
      // Submission history remains available for this session.
    }
  }, [accountScope, loadedAccountScope, problem.id, submissions]);

  useEffect(() => {
    if (practiceMode !== 'learn') {
      setTab('editor');
      setTimerRunning(true);
    }
  }, [practiceMode]);

  const changeLanguage = (nextLanguage) => {
    try {
      window.localStorage.setItem(
        draftKey(problem.id, language, practiceMode === 'review' ? 'review' : 'main', accountScope),
        code
      );
      window.localStorage.setItem(PREFERRED_LANGUAGE_KEY, nextLanguage);
    } catch {
      // Continue with in-memory drafts.
    }
    setLanguage(nextLanguage);
    setCode(practiceMode === 'review'
      ? buildStarterCode(problem.solution, nextLanguage, problem.testCases?.[0])
      : readLocalString(
          draftKey(problem.id, nextLanguage, 'main', accountScope),
          buildStarterCode(problem.solution, nextLanguage, problem.testCases?.[0])
        ));
    setResults(null);
  };

  const resetCode = () => {
    if (typeof window !== 'undefined' && !window.confirm('Reset this language draft to the starter template?')) return;
    setCode(buildStarterCode(problem.solution, language, problem.testCases?.[0]));
    setResults(null);
  };

  const saveSubmission = (res, kind = 'run') => {
    const passed = res.filter((result) => result.passed).length;
    const firstFailed = res.find((result) => !result.passed);
    const allPassed = Boolean(res.length && passed === res.length);
    const label = allPassed
      ? kind === 'submit' ? 'Accepted' : kind === 'custom' ? 'Custom passed' : 'Tests passed'
      : firstFailed?.kind === 'timeout'
        ? 'Time Limit'
        : firstFailed?.kind === 'syntax'
          ? 'Compile Error'
          : firstFailed?.error
            ? 'Runtime Error'
            : kind === 'custom'
              ? 'Custom failed'
              : 'Wrong Answer';
    const entry = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      createdAt: new Date().toISOString(),
      accepted: kind === 'submit' && allPassed,
      label,
      passed,
      total: res.length,
      runtimeMs: res.runtimeMs || 0,
      language,
      languageLabel: getLanguage(language).label,
      code,
      kind,
    };
    setSubmissions((current) => [entry, ...current].slice(0, 20));
  };

  // Open the Trace tab and trace one case: the given case, the first failing
  // case of the last run, or the first visible case.
  const handleTrace = (caseIndex = null, source = 'yours') => {
    onAttempted(problem.id, { track: false });
    const cases = traceCases;
    let index = Number.isInteger(caseIndex) ? caseIndex : 0;
    if (!Number.isInteger(caseIndex) && results) {
      const failedAt = results.findIndex((r) => !r.passed && !r.performance);
      // A stopped (timed-out) run reports only the case it stopped on.
      const failed = failedAt >= 0 && Number.isInteger(results[failedAt].caseIndex) ? results[failedAt].caseIndex : failedAt;
      if (failed >= 0) index = failed < cases.length ? failed : cases.length - 1;
    }
    setTraceRequest((r) => ({ index: Math.max(0, Math.min(index, cases.length - 1)), key: r.key + 1, source }));
    setTab('trace');
  };

  useEffect(() => {
    if (language === 'python') warmUpPython();
  }, [language]);

  useEffect(() => {
    if (language !== 'python' || tab !== 'solution') return undefined;
    let active = true;
    import('./neetcode150/python/index').then(({ PYTHON_SOLUTIONS }) => {
      if (active) setPythonSolution(PYTHON_SOLUTIONS[problem.id] || 'A Python solution for this problem is not available yet.');
    });
    return () => { active = false; };
  }, [language, tab, problem.id]);

  useEffect(() => {
    let active = true;
    setJudgeSuite(null);
    loadJudgeSuite(problem.id).then((suite) => { if (active) setJudgeSuite(suite); });
    return () => { active = false; };
  }, [problem.id]);

  // Run: the visible tests. Submit: visible + hidden tests + one large speed test.
  const handleRun = async (kind = 'run') => {
    onAttempted(problem.id, { durationSeconds: elapsedSeconds, language });
    setIsExecuting(true);
    const judged = await judgeCode({ problem, code, language, kind, suite: judgeSuite });
    const res = judged.results;
    setFailingHiddenCase(judged.failingHiddenCase);
    setIsExecuting(false);
    setResults(res);
    saveSubmission(res, kind);
    const { accepted } = judged;
    setAcceptedSubmission(kind === 'submit' && accepted);
    if (kind === 'submit') {
      if (accepted) resolveMistakes(problem.id, accountScope);
      else recordMistake({ problem, language, results: res, code }, accountScope);
    }
    if (kind === 'submit' && !accepted && practiceMode === 'review') {
      onAttempted(problem.id, { reviewLapse: true });
    }
    if (kind === 'submit' && accepted) {
      onSolved(problem.id, {
        durationSeconds: elapsedSeconds,
        language,
        mode: practiceMode,
        difficulty: problem.difficulty,
        sessionHintDepth: sessionHelpRef.current.hintDepth,
        sessionSolutionViewed: sessionHelpRef.current.solutionViewed,
      });
      if (kind === 'submit') setTimerRunning(false);
    }
  };

  const handleCustomRun = async (testCase) => {
    onAttempted(problem.id, { durationSeconds: elapsedSeconds, language });
    setIsExecuting(true);
    const suite = judgeSuite || await loadJudgeSuite(problem.id);
    const options = judgeOptions(suite);
    const run = language === 'python' ? runPythonTestsAsync : runTestsAsync;
    const res = await run(code, [testCase], { ...options, timeoutMs: language === 'python' ? 8000 : 3000 });
    res.compare = options.compare;
    setIsExecuting(false);
    setResults(res);
    setAcceptedSubmission(false);
    saveSubmission(res, 'custom');
  };

  useEffect(() => {
    const runShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && tab === 'editor') {
        event.preventDefault();
        if (getLanguage(language).runnable) handleRun('run');
      }
    };
    window.addEventListener('keydown', runShortcut);
    return () => window.removeEventListener('keydown', runShortcut);
  });

  const tabs = [
    ['story', 'Story Mode'],
    ['visual', 'Visual'],
    ['editor', 'Editor'],
    ['problem', 'Explanation'],
    ['trace', 'Trace'],
    ['speed', 'Speed lab'],
    ['submissions', `Runs${submissions.length ? ` (${submissions.length})` : ''}`],
    ['solution', 'Solution'],
  ];

  const workspaceTabId = (id) => `${workspaceTabsId}-tab-${id}`;
  const workspacePanelId = (id) => `${workspaceTabsId}-panel-${id}`;
  const workspacePanelProps = (id) => ({
    id: workspacePanelId(id),
    role: 'tabpanel',
    'aria-labelledby': workspaceTabId(id),
    tabIndex: 0,
  });

  const activateWorkspaceTab = (id) => {
    if (id === 'solution') noteSolution();
    setTab(id);
  };

  return (
    <div className="problem-detail-page">
      <ProblemHeader
        problem={problem}
        practiceMode={practiceMode}
        topicColor={topicColor}
        onBack={onBack}
        bookmarked={bookmarked}
        onToggleBookmark={() => toggleBookmark?.(problem.id)}
        isAuthenticated={Boolean(auth?.isAuthenticated)}
        tutorOpen={tutorOpen}
        onOpenTutor={() => openTutor('socratic', 'Help me find the next step without giving away the solution.')}
      />

      <PracticeSessionBar
        mode={practiceMode}
        onModeChange={onPracticeModeChange}
        seconds={elapsedSeconds}
        running={timerRunning}
        onToggleTimer={() => setTimerRunning((value) => !value)}
        onResetTimer={() => setElapsedSeconds(0)}
        topicColor={topicColor}
      />

      <LearningRail
        tab={tab}
        topicColor={topicColor}
        solved={status === 'solved' || acceptedSubmission}
      />

      <div
        role="tablist"
        aria-label="Problem workspace"
        aria-orientation="horizontal"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.35rem',
          marginBottom: '1rem',
          borderBottom: '1px solid var(--border-default)',
        }}
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            id={workspaceTabId(id)}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={workspacePanelId(id)}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => activateWorkspaceTab(id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activateWorkspaceTab(id);
                return;
              }
              const index = tabs.findIndex(([tabId]) => tabId === id);
              const nextIndex = event.key === 'ArrowRight'
                ? (index + 1) % tabs.length
                : event.key === 'ArrowLeft'
                  ? (index - 1 + tabs.length) % tabs.length
                  : event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? tabs.length - 1
                      : null;
              if (nextIndex !== null) {
                event.preventDefault();
                event.currentTarget.parentElement?.querySelectorAll('[role="tab"]')[nextIndex]?.focus();
              }
            }}
            style={{
              padding: '0.52rem 1rem',
              borderRadius: '0.4rem 0.4rem 0 0',
              border: 'none',
              borderBottom: tab === id ? `2px solid ${topicColor}` : '2px solid transparent',
              background: tab === id ? 'var(--bg-card)' : 'transparent',
              color: tab === id ? 'var(--text-primary)' : 'var(--text-muted)',
              fontWeight: tab === id ? 900 : 700,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tabs.filter(([id]) => id !== tab).map(([id]) => (
        <div key={`inactive-panel-${id}`} {...workspacePanelProps(id)} hidden />
      ))}

      {tab === 'story' && (
        <div {...workspacePanelProps('story')}>
          <StoryModePanel
            problem={problem}
            topicColor={topicColor}
            hasTracer
            onStartEditor={() => {
              onAttempted(problem.id, { track: false });
              setTab('editor');
            }}
            onTrace={() => handleTrace(0, 'reference')}
            onFillBlank={() => startBlank(0)}
          />
        </div>
      )}

      {tab === 'editor' && blank && blank.language === language && (
        <FillBlankBanner
          blank={blank}
          onReveal={() => { noteSolution(); setBlank({ ...blank, revealed: true }); }}
          onAnother={() => startBlank(blank.attempt + 1)}
          onClose={() => setBlank(null)}
        />
      )}
      {tab === 'editor' && (
        <div className="leetcode-workspace" {...workspacePanelProps('editor')}>
          <aside className="workspace-problem-pane">
            <div className="workspace-pane-head"><b>Description</b><span>{problem.difficulty}</span></div>
            <ProblemBrief problem={problem} topicColor={topicColor} compact revealPattern={practiceMode === 'learn'} />
            <LearningScratchpad
              key={`${problem.id}:${accountScope || 'guest'}`}
              problem={problem}
              topicColor={topicColor}
              accountScope={accountScope}
            />
            {practiceMode === 'learn' && <HintSystem hints={problem.hints || []} onReveal={noteHint} />}
          </aside>
          <EditorWorkspace
            code={code}
            setCode={setCode}
            handleRun={handleRun}
            handleCustomRun={handleCustomRun}
            handleTrace={handleTrace}
            onShowSolution={() => {
              noteSolution();
              setTab('solution');
            }}
            onReviewVisual={() => setTab('visual')}
            problem={problem}
            results={results}
            topicColor={topicColor}
            allPass={acceptedSubmission}
            nextProblem={nextProblem}
            onNextProblem={onNextProblem}
            language={language}
            onLanguageChange={changeLanguage}
            onResetCode={resetCode}
            practiceRecord={practiceRecord}
            onReflect={onReflect}
            isExecuting={isExecuting}
            tutorRequiresAuth={!auth?.isAuthenticated}
            accountScope={accountScope}
            testCases={visibleCases(problem, judgeSuite)}
            judgeSummary={judgeSuite ? describeSuite(judgeSuite) : ''}
            onExplainFailure={(diagnostic) => {
              const evidence = diagnostic?.firstMismatch || diagnostic?.error || 'the first failing visible case';
              openTutor('debug', `Help me understand why my code failed at ${evidence}. Start from the evidence and ask me one focused question.`);
            }}
          />
        </div>
      )}

      {tab === 'problem' && (
        <div {...workspacePanelProps('problem')} style={{ maxWidth: '850px' }}>
          <ProblemBrief problem={problem} topicColor={topicColor} />
        </div>
      )}

      {tab === 'visual' && (
        <div {...workspacePanelProps('visual')}>
          <ProblemVisualLab problem={problem} topicColor={topicColor} />
        </div>
      )}

      {tab === 'submissions' && (
        <section className="runs-panel" {...workspacePanelProps('submissions')}>
          <div className="runs-panel__header"><div><p>Local run history</p><h3>Compare, recover, and learn from every attempt.</h3></div><span>{submissions.length} saved</span></div>
          <SubmissionHistory submissions={submissions} onRestore={(submission) => { setLanguage(submission.language); setCode(submission.code); setResults(null); setTab('editor'); }} />
        </section>
      )}

      {tab === 'trace' && (
        <div {...workspacePanelProps('trace')}>
          <TracerErrorBoundary>
            <Suspense fallback={<EditorModuleLoading height={240} />}>
              <TraceWorkbench
                problem={problem}
                code={code}
                language={language}
                cases={traceCases}
                judgeOptions={judgeOptions(judgeSuite)}
                initialCaseIndex={traceRequest.index}
                initialSource={traceRequest.source}
                autoRunKey={traceRequest.key}
              />
            </Suspense>
          </TracerErrorBoundary>
        </div>
      )}

      {tab === 'speed' && (
        <div {...workspacePanelProps('speed')}>
          <Suspense fallback={<EditorModuleLoading height={240} />}>
            <ComplexityLab problem={problem} code={code} language={language} />
          </Suspense>
        </div>
      )}

      {tab === 'solution' && (
        <div {...workspacePanelProps('solution')}>
          <SolutionPanel problem={problem} language={language} pythonSolution={pythonSolution} judgeSuite={judgeSuite} topicColor={topicColor} />
        </div>
      )}

      {tutorOpen && !auth?.isAuthenticated && (
        <AuthRequired
          variant="dialog"
          feature="the personal tutor"
          title="Sign in to continue with this problem"
          description="Your private session lets AlgoVista ground coaching in this problem and keep every learner’s data isolated."
          onDismiss={() => setTutorOpen(false)}
        >
          <span />
        </AuthRequired>
      )}

      <ContextualPracticeTutor
        open={tutorOpen && Boolean(auth?.isAuthenticated)}
        onClose={() => setTutorOpen(false)}
        problem={problem}
        code={code}
        language={language}
        testResults={results}
        learnerContext={practiceRecord || {}}
        mode={tutorMode}
        onModeChange={setTutorMode}
        starterQuestion={tutorStarterQuestion}
        conversationKey={problem.id}
        accentColor={topicColor}
        onAsk={askContextualTutor}
        getTraceDiagnosis={diagnoseCurrentFailure}
        onFeedback={(outcome, response) => auth.recordCoachFeedback?.({
          outcome,
          sessionId: `practice-${problem.id}`,
          attemptId: `${problem.id}-${practiceRecord?.attempts || 0}`,
          conceptId: problem.topic || problem.id,
          hintLevel: response?.hintLevel || 0,
        })}
        onVisualAction={() => {
          setTutorOpen(false);
          setTab('visual');
        }}
        onNextExercise={onNextProblem ? () => {
          setTutorOpen(false);
          onNextProblem();
        } : undefined}
      />
    </div>
  );
}
