export const DEFAULT_ACCENT = '#2dd4bf';

export function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export function asArray(value) {
  if (value == null || value === '') return [];
  return Array.isArray(value) ? value : [value];
}

export function asText(value, fallback = '') {
  if (value == null) return fallback;
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (isRecord(value)) {
    return asText(value.text ?? value.content ?? value.summary ?? value.description, fallback);
  }
  return fallback;
}

export function stableId(value, fallback) {
  const id = String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return id || fallback;
}

export function normalizeList(value) {
  return asArray(value).map((item) => asText(item)).filter(Boolean);
}

export function normalizeItems(value) {
  return asArray(value).map((item, index) => {
    if (isRecord(item)) {
      return {
        ...item,
        id: String(item.id ?? item.key ?? index),
        label: asText(item.label ?? item.title ?? item.value, `Item ${index + 1}`),
        value: asText(item.value ?? item.label ?? item.title, ''),
        detail: asText(item.detail ?? item.description ?? item.caption, ''),
      };
    }
    return { id: String(index), label: String(item), value: String(item), detail: '' };
  });
}

export function normalizeStep(step, index, fallbackInvariant, fallbackItems) {
  const source = isRecord(step) ? step : { explanation: step };
  const visual = isRecord(source.visual) ? source.visual : {};
  const items = normalizeItems(source.items ?? visual.items ?? fallbackItems);
  const suppliedActiveIds = asArray(source.activeIds ?? source.activeIndexes ?? visual.activeIds);
  const suppliedCompletedIds = asArray(source.completedIds ?? source.doneIndexes ?? visual.completedIds);
  return {
    id: String(source.id ?? index),
    title: asText(source.title, `Step ${index + 1}`),
    explanation: asText(source.explanation ?? source.description ?? source.text, `Advance to step ${index + 1}.`),
    state: asText(source.state ?? source.snapshot, `Step ${index + 1}`),
    invariant: asText(source.invariant, fallbackInvariant),
    codeLine: asText(source.codeLine ?? source.code, ''),
    decision: asText(source.decision ?? source.question, ''),
    items,
    activeIds: suppliedActiveIds.length || !items.length ? suppliedActiveIds : [index % items.length],
    completedIds: suppliedCompletedIds.length
      ? suppliedCompletedIds
      : items.slice(0, Math.min(index, items.length)).map((item) => item.id),
    discardedIds: asArray(source.discardedIds ?? source.cutIndexes ?? visual.discardedIds),
    labels: isRecord(source.labels) ? source.labels : {},
  };
}

export function normalizeMisconceptions(value) {
  return asArray(value).map((item, index) => {
    if (isRecord(item)) {
      return {
        id: String(item.id ?? index),
        myth: asText(item.myth ?? item.title ?? item.mistake, `Misconception ${index + 1}`),
        truth: asText(item.truth ?? item.correction ?? item.explanation, ''),
        example: asText(item.example ?? item.counterexample, ''),
      };
    }
    return {
      id: String(index),
      myth: String(item),
      truth: 'Test this claim against the invariant and a smallest counterexample.',
      example: '',
    };
  });
}

export function normalizeInterviewPrompts(value) {
  return asArray(value).map((item, index) => {
    if (isRecord(item)) {
      return {
        id: String(item.id ?? index),
        question: asText(item.question ?? item.prompt ?? item.title, `Interview prompt ${index + 1}`),
        followUp: asText(item.followUp ?? item.followup, ''),
        hint: asText(item.hint, ''),
        strongAnswer: normalizeList(item.strongAnswer ?? item.answerPoints ?? item.rubric ?? item.answer),
      };
    }
    return { id: String(index), question: String(item), followUp: '', hint: '', strongAnswer: [] };
  });
}

export function normalizeRetrievalQuestions(value, conceptTitle, invariant, fallbackCriteria = []) {
  const suppliedValue = isRecord(value)
    ? value.questions ?? (value.prompt || value.options || value.criteria ? value : value.question)
    : value;
  const supplied = asArray(suppliedValue);
  const questions = supplied.length ? supplied : [{
    prompt: `Explain ${conceptTitle} in your own words.`,
    criteria: normalizeList(fallbackCriteria).length
      ? normalizeList(fallbackCriteria)
      : [invariant || 'Name the state, update rule, and stopping condition.'],
  }];

  return questions.map((item, index) => {
    const source = isRecord(item) ? item : { prompt: item };
    const options = asArray(source.options).map((option, optionIndex) => {
      if (isRecord(option)) {
        return {
          id: String(option.id ?? option.value ?? optionIndex),
          label: asText(option.label ?? option.text ?? option.value, `Option ${optionIndex + 1}`),
        };
      }
      return { id: String(optionIndex), label: String(option) };
    });
    let correctAnswer = source.correctAnswer ?? source.answer ?? source.correctOption;
    if (typeof correctAnswer === 'number' && options[correctAnswer]) correctAnswer = options[correctAnswer].id;
    const matchingOption = options.find((option) => option.label === String(correctAnswer));
    if (matchingOption) correctAnswer = matchingOption.id;
    return {
      id: String(source.id ?? index),
      prompt: asText(source.prompt ?? source.question, `Retrieval question ${index + 1}`),
      options,
      correctAnswer: correctAnswer == null ? null : String(correctAnswer),
      explanation: asText(source.explanation ?? source.feedback, ''),
      criteria: normalizeList(source.criteria ?? source.answerPoints ?? source.rubric),
    };
  });
}

export function normalizeConcept(input) {
  const concept = isRecord(input) ? input : {};
  const title = asText(concept.title ?? concept.name, 'Untitled concept');
  const explanation = isRecord(concept.explanation) ? concept.explanation : {};
  const mentalInput = isRecord(concept.mentalModel)
    ? concept.mentalModel
    : isRecord(concept.visualModel)
      ? concept.visualModel
      : {};
  const mentalModelCopy = asText(
    isRecord(concept.mentalModel) ? concept.mentalModel.description : concept.mentalModel,
    asText(concept.intuition ?? explanation.mentalModel ?? explanation.intuition, '')
  );
  const invariant = asText(concept.invariant ?? explanation.invariant, mentalModelCopy);
  const modelItems = normalizeItems(mentalInput.items ?? mentalInput.nodes ?? concept.visualItems);
  const defaultItems = modelItems.length ? modelItems : normalizeItems(['Input', 'State', 'Rule', 'Output']);
  const simulationInput = isRecord(concept.simulation) ? concept.simulation : {};
  const rawSteps = asArray(
    simulationInput.steps ?? concept.steps ?? concept.dryRun ?? explanation.steps ?? concept.reasoningSteps
  );
  const fallbackSteps = rawSteps.length
    ? rawSteps
    : ['Name the input and target.', 'Track the smallest useful state.', 'Apply one update rule.', 'Verify the invariant and result.'];
  const steps = fallbackSteps.map((step, index) => normalizeStep(step, index, invariant, defaultItems));
  const complexityInput = isRecord(concept.complexity) ? concept.complexity : {};
  const metrics = asArray(complexityInput.metrics ?? concept.complexityMetrics);
  const inferredMetrics = [
    ['Time', complexityInput.time ?? concept.timeComplexity],
    ['Space', complexityInput.space ?? concept.spaceComplexity],
    ['Best case', complexityInput.best],
    ['Average case', complexityInput.average],
    ['Worst case', complexityInput.worst],
  ].filter(([, value]) => value != null && value !== '').map(([label, value]) => ({ label, value }));
  const normalizedMetrics = (metrics.length ? metrics : inferredMetrics).map((metric, index) => {
    if (isRecord(metric)) {
      return {
        id: String(metric.id ?? index),
        label: asText(metric.label ?? metric.operation ?? metric.case, `Metric ${index + 1}`),
        value: asText(metric.value ?? metric.complexity ?? metric.cost, 'Depends'),
        note: asText(metric.note ?? metric.explanation, ''),
      };
    }
    return { id: String(index), label: `Metric ${index + 1}`, value: String(metric), note: '' };
  });
  const tradeoffSource = complexityInput.tradeoffs ?? concept.tradeoffs;
  const tradeoffs = asArray(tradeoffSource).map((tradeoff, index) => {
    if (isRecord(tradeoff)) {
      return {
        id: String(tradeoff.id ?? index),
        choice: asText(tradeoff.choice ?? tradeoff.title ?? tradeoff.benefit, `Tradeoff ${index + 1}`),
        gain: asText(tradeoff.gain ?? tradeoff.benefit ?? tradeoff.pro, ''),
        cost: asText(tradeoff.cost ?? tradeoff.downside ?? tradeoff.con, ''),
        useWhen: asText(tradeoff.useWhen ?? tradeoff.when, ''),
      };
    }
    return { id: String(index), choice: String(tradeoff), gain: '', cost: '', useWhen: '' };
  });
  const customSections = asArray(explanation.sections ?? concept.sections).map((section, index) => {
    if (isRecord(section)) {
      return {
        id: String(section.id ?? index),
        eyebrow: asText(section.eyebrow, 'Deep dive'),
        title: asText(section.title, `Explanation ${index + 1}`),
        body: normalizeList(section.body ?? section.content ?? section.text),
        points: normalizeList(section.points ?? section.items),
        code: asText(section.code ?? section.template, ''),
      };
    }
    return { id: String(index), eyebrow: 'Deep dive', title: `Explanation ${index + 1}`, body: [String(section)], points: [], code: '' };
  });
  if (normalizeList(concept.reasoningSteps).length) {
    customSections.push({
      id: 'reasoning-recipe',
      eyebrow: 'Reasoning recipe',
      title: 'How to derive it',
      body: [],
      points: normalizeList(concept.reasoningSteps),
      code: '',
    });
  }
  if (asText(concept.practice, '')) {
    customSections.push({
      id: 'practice-transfer',
      eyebrow: 'Apply',
      title: 'Try it without notes',
      body: [asText(concept.practice)],
      points: [],
      code: '',
    });
  }
  if (asText(concept.template, '')) {
    customSections.push({
      id: 'implementation-template',
      eyebrow: 'Code shape',
      title: 'Implementation skeleton',
      body: [],
      points: [],
      code: asText(concept.template),
    });
  }

  return {
    raw: concept,
    id: String(concept.id ?? stableId(title, 'concept')),
    title,
    section: asText(concept.section ?? concept.sectionTitle ?? concept.category, 'Concept studio'),
    level: asText(concept.level ?? concept.difficulty, 'All levels'),
    headline: asText(concept.headline ?? concept.summary ?? concept.focus, `Build a visual, explainable mental model for ${title}.`),
    objective: asText(concept.objective ?? concept.outcome ?? explanation.objective, ''),
    tags: normalizeList(concept.tags ?? concept.patterns ?? concept.useCases).slice(0, 6),
    accent: asText(concept.color ?? concept.accentColor, DEFAULT_ACCENT),
    explanation: {
      coreIdea: asText(explanation.coreIdea ?? concept.coreIdea ?? concept.description, ''),
      intuition: asText(explanation.intuition ?? concept.intuition, mentalModelCopy),
      invariant,
      whenToUse: asText(explanation.whenToUse ?? concept.whenToUse ?? concept.pattern, ''),
      sections: customSections,
    },
    mentalModel: {
      title: asText(mentalInput.title, `${title} mental model`),
      description: asText(mentalInput.description, mentalModelCopy || invariant),
      kind: stableId(mentalInput.kind ?? concept.kind ?? concept.visual ?? 'flow', 'flow'),
      items: defaultItems,
      legend: normalizeList(mentalInput.legend),
    },
    simulation: {
      title: asText(simulationInput.title, 'Trace the state change'),
      description: asText(simulationInput.description, 'Move one decision at a time and predict the next state before advancing.'),
      steps,
    },
    complexity: {
      summary: asText(complexityInput.summary ?? concept.complexitySummary, ''),
      metrics: normalizedMetrics.length
        ? normalizedMetrics
        : [{ id: 'implementation', label: 'Cost', value: 'Implementation-dependent', note: 'Count repeated work and extra state.' }],
      tradeoffs,
    },
    misconceptions: normalizeMisconceptions(concept.misconceptions ?? concept.traps),
    interviewPrompts: normalizeInterviewPrompts(concept.interviewPrompts ?? concept.interviewQuestions),
    retrievalQuestions: normalizeRetrievalQuestions(
      concept.retrievalCheck ?? concept.retrievalQuestions,
      title,
      invariant,
      concept.checkpoints
    ),
  };
}
