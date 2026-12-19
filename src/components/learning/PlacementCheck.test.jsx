import { fireEvent, render, screen } from '@testing-library/react';
import PlacementCheck from './PlacementCheck';
import { DSA_BEGINNERS_CURRICULUM } from '../../data/dsaBeginnersCurriculum';
import { PLACEMENT_QUESTIONS } from '../../data/placementQuiz';

beforeEach(() => window.localStorage.clear());

test('ten questions lead to a starting section that is remembered', () => {
  const onPlace = vi.fn();
  const { unmount } = render(<PlacementCheck sections={DSA_BEGINNERS_CURRICULUM} onPlace={onPlace} />);
  fireEvent.click(screen.getByRole('button', { name: 'Take the placement check' }));
  PLACEMENT_QUESTIONS.forEach((q, i) => {
    const pick = i === 2 ? 'I don\'t know' : null; // miss the binary search question
    if (pick) fireEvent.click(screen.getByRole('button', { name: pick }));
    else fireEvent.click(screen.getByRole('radio', { name: q.options[q.answer] }));
    fireEvent.click(screen.getByRole('button', { name: i < 9 ? 'Next' : 'See where to start' }));
  });
  expect(screen.getByRole('heading', { name: 'Start with Arrays' })).toBeInTheDocument();
  expect(screen.getByText(/You got 9 of 10\. You can skim Foundations\./)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Start at Arrays' }));
  expect(onPlace).toHaveBeenCalledWith('arrays');
  unmount();

  render(<PlacementCheck sections={DSA_BEGINNERS_CURRICULUM} onPlace={onPlace} />);
  expect(screen.getByText(/Your starting point: Arrays/)).toBeInTheDocument();
});
