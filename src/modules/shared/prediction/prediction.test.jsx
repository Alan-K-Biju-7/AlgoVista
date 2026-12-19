import { fireEvent, render, screen, within } from '@testing-library/react';
import BubbleSortVisualizer from '../../sorting/BubbleSortVisualizer';
import BinarySearchVisualizer from '../../searching/BinarySearchVisualizer';

beforeEach(() => window.localStorage.clear());

function enablePrediction(id) {
  fireEvent.click(screen.getByTestId(`predict-toggle-${id}`));
}

test('bubble sort asks before each step, scores the answer, then shows the step', () => {
  render(<BubbleSortVisualizer />);
  enablePrediction('bubble-sort');

  fireEvent.click(screen.getByRole('button', { name: 'Step' }));
  // [5, 1, 4, 2, 8]: 5 > 1, so the first comparison swaps.
  expect(screen.getByText(/Comparing 5 \(index 0\) with 1 \(index 1\)/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Step' })).toBeDisabled();

  fireEvent.click(screen.getByRole('button', { name: 'Yes, swap' }));
  expect(within(screen.getByRole('region', { name: 'Predict the next step' })).getByRole('status')).toHaveTextContent('Right.');
  expect(screen.getByText(/1\/1 right/)).toBeInTheDocument();
  expect(screen.getByText(/Swapped positions 0 and 1/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Step' }));
  // Now [1, 5, 4, 2, 8]: 5 > 4 swaps; answering "no" is wrong.
  fireEvent.click(screen.getByRole('button', { name: 'No, leave them' }));
  expect(within(screen.getByRole('region', { name: 'Predict the next step' })).getByRole('status')).toHaveTextContent('Not quite: Yes, swap.');
  expect(screen.getByText(/1\/2 right/)).toBeInTheDocument();

  const stored = JSON.parse(window.localStorage.getItem('algovista.predict.v1'));
  expect(stored.scores['bubble-sort']).toEqual({ right: 1, total: 2 });
});

test('"Just show me" runs the step without scoring, and steps run straight away when prediction is off', () => {
  render(<BubbleSortVisualizer />);
  fireEvent.click(screen.getByRole('button', { name: 'Step' }));
  expect(screen.getByText(/Swapped positions 0 and 1/)).toBeInTheDocument();

  enablePrediction('bubble-sort');
  fireEvent.click(screen.getByRole('button', { name: 'Step' }));
  fireEvent.click(screen.getByRole('button', { name: 'Just show me' }));
  expect(screen.queryByText(/right \(/)).not.toBeInTheDocument();
  expect(screen.getByText(/Swapped positions 1 and 2/)).toBeInTheDocument();
});

test('binary search asks which half the search continues in', () => {
  render(<BinarySearchVisualizer />);
  enablePrediction('binary-search');
  fireEvent.change(screen.getByPlaceholderText('number to find'), { target: { value: '45' } });
  fireEvent.click(screen.getByRole('button', { name: /Prepare/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Step' }));
  const group = screen.getByRole('group', { name: /mid = 4 and A\[mid\] = 16/ });
  fireEvent.click(within(group).getByRole('button', { name: 'Search the right half' }));
  expect(within(screen.getByRole('region', { name: 'Predict the next step' })).getByRole('status')).toHaveTextContent('Right.');
});
