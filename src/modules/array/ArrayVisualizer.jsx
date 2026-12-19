import { useState } from 'react';
import ArrayControls from '../../components/visualizer/ArrayControls';
import ArrayView from '../../components/visualizer/ArrayView';
import ArrayHistory from '../../components/visualizer/ArrayHistory';
import { parseNumberInput } from '../shared/parseNumberInput';

const MAX_ARRAY_LENGTH = 40;

function ArrayVisualizer() {
  const [values, setValues] = useState([3, 7, 1, 9, 5]);
  const [inputValue, setInputValue] = useState('');
  const [indexValue, setIndexValue] = useState('');
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState([]);

  const [searchValue, setSearchValue] = useState('');
  const [currentSearchIndex, setCurrentSearchIndex] = useState(null);
  const [searchFoundIndex, setSearchFoundIndex] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isStepMode, setIsStepMode] = useState(false);
  const [stepTarget, setStepTarget] = useState(null);

  const resetMessage = () => setMessage('');

  const pushHistory = (text) => {
    setHistory((prev) => [
      { id: prev.length + 1, text },
      ...prev.slice(0, 9),
    ]);
  };

  const handleInsert = () => {
    resetMessage();
    const parsed = parseNumberInput(inputValue, { label: 'a number to insert' });
    if (parsed.error) { setMessage(parsed.error); return; }
    if (values.length >= MAX_ARRAY_LENGTH) { setMessage(`The visualizer holds up to ${MAX_ARRAY_LENGTH} values. Delete one first.`); return; }
    const next = [...values, parsed.value];
    setValues(next);
    const msg = `Inserted ${parsed.value} at index ${next.length - 1}.`;
    setMessage(msg);
    pushHistory(msg);
    setInputValue('');
  };

  const handleUpdate = () => {
    resetMessage();
    const idx = Number(indexValue);
    if (!Number.isInteger(idx) || idx < 0 || idx >= values.length) {
      setMessage('Please enter a valid index inside the array range.');
      return;
    }
    const parsed = parseNumberInput(inputValue, { label: 'a new value to write at that index' });
    if (parsed.error) { setMessage(parsed.error); return; }
    const next = [...values];
    const old = next[idx];
    next[idx] = parsed.value;
    setValues(next);
    const msg = `Updated index ${idx} from ${old} to ${parsed.value}.`;
    setMessage(msg);
    pushHistory(msg);
  };

  const handleDelete = () => {
    resetMessage();
    const idx = Number(indexValue);
    if (!Number.isInteger(idx) || idx < 0 || idx >= values.length) {
      setMessage('Please enter a valid index to delete.');
      return;
    }
    const deleted = values[idx];
    const next = values.filter((_, i) => i !== idx);
    setValues(next);
    const msg = `Deleted value ${deleted} at index ${idx}.`;
    setMessage(msg);
    pushHistory(msg);
  };

  const handleReset = () => {
    setValues([3, 7, 1, 9, 5]);
    setInputValue('');
    setIndexValue('');
    setSearchValue('');
    setCurrentSearchIndex(null);
    setSearchFoundIndex(null);
    const msg = 'Reset the array back to its starting state.';
    setMessage(msg);
    setHistory([]);
    setIsSearching(false);
    setIsStepMode(false);
    setStepTarget(null);
  };

  // Auto‑run linear search
  const handleLinearSearch = () => {
    if (searchValue.trim() === '') {
      setMessage('Please enter a value to search for.');
      return;
    }
    if (values.length === 0) {
      setMessage('The array is empty. Add some values first.');
      return;
    }

    const target = Number(searchValue);

    setIsSearching(true);
    setIsStepMode(false);
    setCurrentSearchIndex(0);
    setSearchFoundIndex(null);
    setMessage(`Starting linear search for ${target}.`);

    let i = 0;

    const intervalId = setInterval(() => {
      setCurrentSearchIndex(i);

      if (values[i] === target) {
        const msg = `Found ${target} at index ${i} using linear search.`;
        setMessage(msg);
        pushHistory(msg);
        setSearchFoundIndex(i);
        setIsSearching(false);
        clearInterval(intervalId);
        return;
      }

      i += 1;

      if (i >= values.length) {
        const msg = `Did not find ${target} in the current array.`;
        setMessage(msg);
        pushHistory(msg);
        setIsSearching(false);
        setCurrentSearchIndex(null);
        clearInterval(intervalId);
      }
    }, 600);
  };

  // Manual step‑by‑step mode
  const handlePrepareStepSearch = () => {
    if (searchValue.trim() === '') {
      setMessage('Please enter a value to search for.');
      return;
    }
    if (values.length === 0) {
      setMessage('The array is empty. Add some values first.');
      return;
    }

    const target = Number(searchValue);

    setIsSearching(true);
    setIsStepMode(true);
    setStepTarget(target);
    setCurrentSearchIndex(0);
    setSearchFoundIndex(null);
    setMessage(
      `Linear search ready for ${target}. Click "Next step" to walk through.`
    );
  };

  const handleNextSearchStep = () => {
    if (!isStepMode || stepTarget == null) {
      setMessage('Click "Prepare step search" first.');
      return;
    }

    if (currentSearchIndex == null || currentSearchIndex >= values.length) {
      setMessage('Search has already finished.');
      return;
    }

    const idx = currentSearchIndex;
    const target = stepTarget;

    if (values[idx] === target) {
      const msg = `Found ${target} at index ${idx} (manual step mode).`;
      setMessage(msg);
      pushHistory(msg);
      setSearchFoundIndex(idx);
      setIsSearching(false);
      setIsStepMode(false);
      return;
    }

    const nextIndex = idx + 1;

    if (nextIndex >= values.length) {
      const msg = `Did not find ${target} in the current array (manual mode).`;
      setMessage(msg);
      pushHistory(msg);
      setIsSearching(false);
      setIsStepMode(false);
      setCurrentSearchIndex(null);
      return;
    }

    setCurrentSearchIndex(nextIndex);
    setMessage(`Checking index ${nextIndex}...`);
  };

  return (
    <section style={{ marginTop: '2rem' }}>
      <h2 style={{ marginBottom: '1rem' }}>Array visualizer</h2>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '2fr 3fr 2fr',
          gap: '1.5rem',
          alignItems: 'flex-start',
        }}
      >
        <ArrayControls
          inputValue={inputValue}
          indexValue={indexValue}
          message={message}
          searchValue={searchValue}
          isSearching={isSearching}
          isStepMode={isStepMode}
          onInputChange={(e) => setInputValue(e.target.value)}
          onIndexChange={(e) => setIndexValue(e.target.value)}
          onSearchValueChange={(e) => setSearchValue(e.target.value)}
          onInsert={handleInsert}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onReset={handleReset}
          onLinearSearch={handleLinearSearch}          // auto‑run
          onPrepareStepSearch={handlePrepareStepSearch} // step mode
          onNextSearchStep={handleNextSearchStep}
        />

        <ArrayView
          values={values}
          currentSearchIndex={currentSearchIndex}
          searchFoundIndex={searchFoundIndex}
        />

        <ArrayHistory history={history} />
      </div>
    </section>
  );
}

export default ArrayVisualizer;
