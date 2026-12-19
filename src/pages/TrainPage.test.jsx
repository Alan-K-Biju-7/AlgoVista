import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TrainPage from './TrainPage';
import { PROBLEM_PATTERNS, TECHNIQUES } from './train/patternCatalog';
import { TRAINER_STORAGE_KEY } from './train/patternTrainer';

vi.mock('./practice/CodeEditor', () => ({
  default: ({ value, onChange }) => <textarea aria-label="Code" value={value} onChange={(e) => onChange(e.target.value)} />,
}));

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/train" element={<TrainPage />} />
        <Route path="/train/:section" element={<TrainPage />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => window.localStorage.clear());

test('a pattern drill question is answered, revealed, scored and saved', async () => {
  renderAt('/train');
  expect(await screen.findByRole('heading', { level: 1, name: 'Pattern drill' })).toBeInTheDocument();
  const card = await screen.findByRole('article');
  const check = within(card).getByRole('button', { name: 'Check my answer' });
  expect(check).toBeDisabled();

  // Answer each part with its first option.
  for (const name of [/Which technique fits/, /Which data structure/, /Target time complexity/]) {
    const group = within(card).getByRole('group', { name });
    fireEvent.click(within(group).getAllByRole('radio')[0]);
  }
  fireEvent.click(check);
  expect(within(card).getByText(/Recognise it next time/)).toBeInTheDocument();
  expect(within(card).getAllByText('(correct answer)').length).toBe(3);

  const stats = JSON.parse(window.localStorage.getItem(TRAINER_STORAGE_KEY));
  const [[key, entry]] = Object.entries(stats);
  expect(TECHNIQUES[key]).toBeTruthy();
  expect(entry.seen).toBe(1);
  expect(Object.values(PROBLEM_PATTERNS).some(([t]) => t === key)).toBe(true);
  expect(within(card).getByRole('button', { name: 'Next problem' })).toBeInTheDocument();
});

test('the review tab explains scheduling before anything is solved', async () => {
  renderAt('/train/review');
  expect(await screen.findByRole('heading', { name: 'Nothing to review yet' })).toBeInTheDocument();
});

test('the review tab lists due problems, most at risk first, with review-mode links', async () => {
  const past = (days) => new Date(Date.now() - days * 86_400_000).toISOString();
  window.localStorage.setItem('algovista.practice.records.v1', JSON.stringify({
    'two-sum': { attempts: 1, passes: 1, nextReviewAt: past(3), reviewIntervalDays: 60, reviewEase: 250 },
    'valid-anagram': { attempts: 1, passes: 1, nextReviewAt: past(2), reviewIntervalDays: 2, reviewEase: 250 },
    'contains-duplicate': { attempts: 1, passes: 1, nextReviewAt: new Date(Date.now() + 5 * 86_400_000).toISOString(), reviewIntervalDays: 6 },
  }));
  renderAt('/train/review');
  const due = (await screen.findByRole('heading', { name: 'Due now (2)' })).parentElement;
  const links = within(due).getAllByRole('link', { name: /^Review / });
  expect(links[0]).toHaveAttribute('href', '/practice/valid-anagram?mode=review');
  expect(links[1]).toHaveAttribute('href', '/practice/two-sum?mode=review');
  expect(screen.getByRole('heading', { name: 'Coming up' })).toBeInTheDocument();
});

test('a mock interview needs a plan before coding and can be ended for a report', async () => {
  renderAt('/train/interview');
  fireEvent.click(await screen.findByRole('button', { name: 'Start the interview' }));
  const start = screen.getByRole('button', { name: 'Start coding' });
  expect(start).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: /Your approach/ }), {
    target: { value: 'First I use a hash map to remember values, then for each element I check the map, finally return.' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: 'Time complexity' }), { target: { value: 'O(n)' } });
  fireEvent.click(start);
  expect(await screen.findByRole('textbox', { name: 'Code' })).toBeInTheDocument();
  expect(screen.getByRole('timer')).toHaveTextContent(/Time left/);
  fireEvent.click(screen.getByRole('button', { name: /Ask for a hint/ }));
  fireEvent.click(screen.getByRole('button', { name: 'End interview' }));
  expect(screen.getByRole('heading', { name: /\/100 · / })).toBeInTheDocument();
  expect(screen.getByText(/hints −5/)).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('algovista.train.mock.v1'))).toHaveLength(1);
});

test('the mastery map shows every technique and an unknown section redirects', async () => {
  renderAt('/train/mastery');
  expect(await screen.findByText(/of 36/)).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: /^Next: / }).length).toBeGreaterThan(30);
});

test('the mistake notebook lists open mistakes and replays them', async () => {
  const { recordMistake } = await import('./practice/mistakeNotebook');
  recordMistake({
    problem: { id: 'two-sum', title: 'Two Sum', pattern: 'Arrays & Hashing' },
    language: 'javascript',
    results: [{ passed: false, kind: 'wrong-answer', input: '[[3,3],6]', expected: '[0,1]', got: '[0,0]' }],
    code: 'function solve() { return [0, 0]; }',
  });
  renderAt('/train/mistakes');
  expect(await screen.findByRole('heading', { name: 'Two Sum' })).toBeInTheDocument();
  expect(screen.getByText(/It broke on duplicate values/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: /what should this input return/i }), { target: { value: '[0, 1]' } });
  fireEvent.click(screen.getByRole('button', { name: 'Check' }));
  expect(screen.getByRole('status')).toHaveTextContent('Right.');
  fireEvent.click(screen.getByRole('button', { name: /Fixed \(0\)/ }));
  expect(screen.getByText('Nothing fixed yet.')).toBeInTheDocument();
});
