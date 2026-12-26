export function validate(data) {
  if (!Array.isArray(data) || !data.length) throw new Error('Expected a non-empty JSON array.');
  const ids = new Set();
  const text = value => typeof value === 'string' && !!value.trim();
  data.forEach((row, i) => {
    const fail = msg => { throw new Error('Question ' + (i + 1) + ' · ' + msg); };
    if (![row?.id, row?.name, row?.question, row?.explanation].every(text)) fail('Incomplete question.');
    if (ids.has(row.id)) fail('Duplicate intervention.');
    ids.add(row.id);
    if (!Array.isArray(row.answers) || row.answers.length !== 3 || new Set(row.answers).size !== 3 ||
        !row.answers.every(text) || ![0,1,2].includes(row.correct)) fail('Expected three unique choices and a zero-based answer.');
    for (const result of [row.mouse, row.human]) {
      if (![result?.label, result?.finding, result?.limitations].every(text)) fail('Incomplete evidence.');
      if (!Array.isArray(result.sources) || !result.sources.length ||
          !result.sources.every(s => text(s.title) && /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/?$/.test(s.url)))
        fail('Expected PubMed references for each group.');
    }
  });
}

export function newRound(questions) {
  return { questions, index: 0, answers: [] };
}

export function pick(round, answer) {
  if (![0,1,2].includes(answer) || round.index >= round.questions.length || round.answers.length !== round.index) return;
  round.answers.push(answer);
}

export function advance(round) {
  if (round.answers.length === round.index + 1) round.index++;
}

export function missed(round) {
  return round.questions.filter((q, i) => i < round.answers.length && round.answers[i] !== q.correct);
}
