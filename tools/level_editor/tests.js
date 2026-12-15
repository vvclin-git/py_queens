(function () {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push(`PASS ${name}`);
    } catch (error) {
      results.push(`FAIL ${name}: ${error.message}`);
    }
  }

  function assert(condition, message) {
    if (!condition) throw new Error(message);
  }

  window.addEventListener('DOMContentLoaded', () => {
    const api = window.QueensLevelEditor;

    test('plain matrix validates', () => {
      api.validateMatrix([[0, 1], [1, 0]]);
    });

    test('non-square matrix fails validation', () => {
      let failed = false;
      try {
        api.validateMatrix([[0, 1, 2], [1, 0]]);
      } catch (_) {
        failed = true;
      }
      assert(failed, 'expected validation failure');
    });

    test('cluster colors separates two obvious colors', () => {
      const clusters = api.clusterColors([[250, 20, 20], [245, 25, 25], [20, 20, 250], [25, 25, 245]], 2, 8);
      assert(new Set(clusters.assignments).size === 2, 'expected two clusters');
    });

    test('illegal game handler hook returns empty highlights', () => {
      const result = api.defaultIllegalGameHandler([[0]]);
      assert(result.highlights instanceof Set, 'expected highlight Set');
      assert(result.invalid === false, 'expected valid result');
    });

    test('connectivity guardrail accepts connected regions', () => {
      const result = api.validateRegionConnectivity([
        [0, 0, 1],
        [2, 0, 1],
        [2, 2, 1]
      ]);
      assert(result.invalid === false, 'expected connected regions to pass');
      assert(result.highlights.size === 0, 'expected no highlights');
    });

    test('connectivity guardrail highlights smaller disconnected component', () => {
      const result = api.validateRegionConnectivity([
        [0, 0, 1],
        [0, 1, 1],
        [2, 2, 0]
      ]);
      assert(result.invalid === true, 'expected disconnected region');
      assert(result.message.includes('0'), 'expected region 0 in warning');
      assert(result.highlights.has('2,2'), 'expected isolated cell highlight');
      assert(!result.highlights.has('0,0'), 'expected largest component to stay unmarked');
    });

    test('connectivity guardrail reports multiple disconnected regions', () => {
      const result = api.validateRegionConnectivity([
        [0, 1, 2],
        [1, 1, 2],
        [0, 2, 1]
      ]);
      assert(result.invalid === true, 'expected disconnected regions');
      assert(result.message.includes('0'), 'expected region 0 in warning');
      assert(result.message.includes('1'), 'expected region 1 in warning');
      assert(result.message.includes('2'), 'expected region 2 in warning');
    });

    test('solver diagnostics message includes wall-clock timing breakdown', () => {
      const message = api.formatSolverMessage([{ row: 0, col: 0, step: 1 }], {
        total_wall_ms: 30420,
        python_solve_ms: 29910,
        pyodide_load_ms: 420,
        result_parse_ms: 8,
        render_ms: 12,
        steps: 42,
        backtracks: 7,
        solved: true
      });
      assert(message.includes('Total: 30.42 s'), 'expected total wall timing');
      assert(message.includes('Solve: 29.91 s'), 'expected Python solve timing');
      assert(message.includes('Setup: 420 ms'), 'expected Pyodide setup timing');
      assert(message.includes('Parse: 8 ms'), 'expected parse timing');
      assert(message.includes('Render: 12 ms'), 'expected render timing');
      assert(message.includes('Steps: 42'), 'expected step count');
      assert(message.includes('Backtracks: 7'), 'expected backtrack count');
    });

    test('solver diagnostics message handles missing timing fields', () => {
      const message = api.formatSolverMessage([], {
        steps: 3,
        backtracks: 2,
        solved: false
      });
      assert(message.includes('No solution found.'), 'expected solved status');
      assert(message.includes('Steps: 3'), 'expected step count');
      assert(message.includes('Backtracks: 2'), 'expected backtrack count');
      assert(!message.includes('undefined'), 'expected no undefined text');
      assert(!message.includes('CPU:'), 'expected no CPU timing');
    });

    test('solver JSON output includes game solution and diagnostics', () => {
      api.state.regions = [[0, 1], [1, 0]];
      api.state.solution = [{ row: 0, col: 1, step: 1 }];
      api.state.solverStats = {
        total_wall_ms: 1200,
        steps: 5,
        backtracks: 4,
        solved: true
      };
      document.getElementById('solver-message').textContent = 'Solved with 1 queens. Total: 1.20 s.';

      const output = api.buildSolverOutput();
      assert(JSON.stringify(output.game) === JSON.stringify([[0, 1], [1, 0]]), 'expected game matrix');
      assert(output.solution.length === 1, 'expected solution cells');
      assert(output.diagnostics.text.includes('Solved with 1 queens'), 'expected diagnostic text');
      assert(output.diagnostics.stats.steps === 5, 'expected raw stats');
    });

    document.getElementById('results').textContent = results.join('\n');
  });
}());
