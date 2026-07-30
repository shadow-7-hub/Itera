/**
 * ITERA - Iterative Linear System Solver - Frontend Controller
 * Handles Tab Switching, Dynamic Matrix Input, Theme, and Result Rendering.
 */

document.addEventListener('DOMContentLoaded', () => {
    const tabJacobi = document.getElementById('tab-jacobi');
    const tabSeidel = document.getElementById('tab-gauss_seidel');
    const methodInput = document.getElementById('method-input');
    const methodTitle = document.getElementById('method-title');
    const methodDesc = document.getElementById('method-desc');

    const nSelect = document.getElementById('n-select');
    const matrixGrid = document.getElementById('matrix-grid');
    const x0Grid = document.getElementById('x0-grid');
    const equationsTextarea = document.getElementById('equations-textarea');
    const parseEqBtn = document.getElementById('parse-eq-btn');
    const parseEqStatus = document.getElementById('parse-eq-status');
    const iterationDetailList = document.getElementById('iteration-detail-list');
    const tolInput = document.getElementById('tol-input');
    const maxIterInput = document.getElementById('maxiter-input');
    const autoRearrangeInput = document.getElementById('auto-rearrange-input');

    const form = document.getElementById('solver-form');
    const solveBtn = document.getElementById('solve-btn');
    const btnText = solveBtn.querySelector('.btn-text');
    const btnSpinner = solveBtn.querySelector('.btn-spinner');

    const errorBanner = document.getElementById('error-banner');
    const errorMessage = document.getElementById('error-message');

    const resultsContainer = document.getElementById('results-container');
    const resMethodTag = document.getElementById('res-method-tag');
    const resExecTime = document.getElementById('res-exec-time');
    const resValue = document.getElementById('res-value');
    const resConverged = document.getElementById('res-converged');
    const resIterations = document.getElementById('res-iterations');
    const resTolerance = document.getElementById('res-tolerance');
    const resRearranged = document.getElementById('res-rearranged');

    const dominanceNote = document.getElementById('dominance-note');
    const dominanceTableBody = document.getElementById('dominance-table-body');

    const resRewriteList = document.getElementById('res-rewrite-list');

    const iterationTableHead = document.getElementById('iteration-table-head');
    const iterationTableBody = document.getElementById('iteration-table-body');

    const graphCard = document.getElementById('graph-card');
    const resPlotImg = document.getElementById('res-plot-img');

    const presetBtns = document.querySelectorAll('.chip-btn');

    // Modal
    const infoToggleBtn = document.getElementById('info-toggle-btn');
    const aboutModal = document.getElementById('about-modal');
    const aboutModalClose = document.getElementById('about-modal-close');

    function openAboutModal() {
        aboutModal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }
    function closeAboutModal() {
        aboutModal.classList.add('hidden');
        document.body.style.overflow = '';
    }
    infoToggleBtn.addEventListener('click', openAboutModal);
    aboutModalClose.addEventListener('click', closeAboutModal);
    aboutModal.addEventListener('click', (e) => { if (e.target === aboutModal) closeAboutModal(); });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !aboutModal.classList.contains('hidden')) closeAboutModal();
    });

    // Theme
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const themeIconSun = document.getElementById('theme-icon-sun');
    const themeIconMoon = document.getElementById('theme-icon-moon');
    const themeToggleText = document.getElementById('theme-toggle-text');
    let currentTheme = localStorage.getItem('app-theme') || 'dark';

    function applyTheme(theme) {
        currentTheme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('app-theme', theme);
        if (theme === 'light') {
            themeIconSun.classList.remove('hidden');
            themeIconMoon.classList.add('hidden');
            themeToggleText.textContent = 'Light';
        } else {
            themeIconSun.classList.add('hidden');
            themeIconMoon.classList.remove('hidden');
            themeToggleText.textContent = 'Dark';
        }
    }
    themeToggleBtn.addEventListener('click', () => {
        applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
        if (!resultsContainer.classList.contains('hidden')) form.dispatchEvent(new Event('submit'));
    });
    applyTheme(currentTheme);

    const DEFAULT_LETTERS = ['x', 'y', 'z', 'w', 'u', 'p', 'q', 'r'];
    function defaultVarNames(n) {
        return DEFAULT_LETTERS.length >= n
            ? DEFAULT_LETTERS.slice(0, n)
            : Array.from({ length: n }, (_, i) => `x${i + 1}`);
    }
    // Tracks whatever variable names are currently in play (either the
    // defaults for the selected n, or names parsed from the free-form
    // equation box). Kept in one place so the grid, X0 panel, and the
    // payload sent to /api/solve always agree with each other.
    let currentVarNames = defaultVarNames(3);

    const METHODS = {
        jacobi: {
            title: 'Gauss-Jacobi Setup',
            desc: 'Solve AX = b by iterating each equation using only the previous iterate\u2019s values.',
            tag: 'Gauss-Jacobi Method'
        },
        gauss_seidel: {
            title: 'Gauss-Seidel Setup',
            desc: 'Solve AX = b by iterating each equation, immediately re-using freshly updated values within the same pass.',
            tag: 'Gauss-Seidel Method'
        }
    };

    function switchTab(methodKey) {
        const config = METHODS[methodKey];
        if (!config) return;
        methodInput.value = methodKey;
        methodTitle.textContent = config.title;
        methodDesc.textContent = config.desc;
        if (methodKey === 'jacobi') {
            tabJacobi.classList.add('active'); tabJacobi.setAttribute('aria-selected', 'true');
            tabSeidel.classList.remove('active'); tabSeidel.setAttribute('aria-selected', 'false');
        } else {
            tabSeidel.classList.add('active'); tabSeidel.setAttribute('aria-selected', 'true');
            tabJacobi.classList.remove('active'); tabJacobi.setAttribute('aria-selected', 'false');
        }
        hideError();
    }
    tabJacobi.addEventListener('click', () => switchTab('jacobi'));
    tabSeidel.addEventListener('click', () => switchTab('gauss_seidel'));

    // ---- Dynamic Matrix Grid ----
    function buildMatrixGrid(n, values) {
        matrixGrid.innerHTML = '';
        matrixGrid.style.setProperty('--n-cols', n + 2); // n coeffs + '=' + b
        for (let i = 0; i < n; i++) {
            const rowWrap = document.createElement('div');
            rowWrap.className = 'matrix-row';
            for (let j = 0; j < n; j++) {
                const cell = document.createElement('div');
                cell.className = 'matrix-cell';
                const inp = document.createElement('input');
                inp.type = 'text';
                inp.className = 'form-control matrix-input code-font';
                inp.id = `a-${i}-${j}`;
                inp.value = (values && values.A) ? values.A[i][j] : (i === j ? '1' : '0');
                const label = document.createElement('span');
                label.className = 'matrix-varlabel';
                label.textContent = currentVarNames[j] || `x${j+1}`;
                cell.appendChild(inp);
                cell.appendChild(label);
                rowWrap.appendChild(cell);
                if (j < n - 1) {
                    const plus = document.createElement('span');
                    plus.className = 'matrix-op';
                    plus.textContent = '+';
                    rowWrap.appendChild(plus);
                }
            }
            const eq = document.createElement('span');
            eq.className = 'matrix-op matrix-eq';
            eq.textContent = '=';
            rowWrap.appendChild(eq);

            const bCell = document.createElement('div');
            bCell.className = 'matrix-cell';
            const bInp = document.createElement('input');
            bInp.type = 'text';
            bInp.className = 'form-control matrix-input code-font';
            bInp.id = `b-${i}`;
            bInp.value = (values && values.b) ? values.b[i] : '0';
            bCell.appendChild(bInp);
            rowWrap.appendChild(bCell);

            matrixGrid.appendChild(rowWrap);
        }
    }

    function buildX0Grid(n, x0values) {
        x0Grid.innerHTML = '';
        for (let i = 0; i < n; i++) {
            const cell = document.createElement('div');
            cell.className = 'matrix-cell';
            const inp = document.createElement('input');
            inp.type = 'text';
            inp.className = 'form-control matrix-input code-font';
            inp.id = `x0-${i}`;
            inp.value = (x0values ? x0values[i] : '0');
            const label = document.createElement('span');
            label.className = 'matrix-varlabel';
            label.textContent = `${currentVarNames[i] || 'x' + (i+1)}\u207d\u2070\u207e`;
            cell.appendChild(inp);
            cell.appendChild(label);
            x0Grid.appendChild(cell);
        }
    }

    function readMatrix(n) {
        const A = [];
        const b = [];
        for (let i = 0; i < n; i++) {
            const row = [];
            for (let j = 0; j < n; j++) {
                row.push(document.getElementById(`a-${i}-${j}`).value);
            }
            A.push(row);
            b.push(document.getElementById(`b-${i}`).value);
        }
        return { A, b };
    }

    function readX0(n) {
        const x0 = [];
        for (let i = 0; i < n; i++) x0.push(document.getElementById(`x0-${i}`).value);
        return x0;
    }

    nSelect.addEventListener('change', () => {
        const n = parseInt(nSelect.value, 10);
        currentVarNames = defaultVarNames(n);
        buildMatrixGrid(n);
        buildX0Grid(n);
        hideError();
        clearParseStatus();
    });

    buildMatrixGrid(3);
    buildX0Grid(3);

    // ---- Presets (from the coursework PDFs) ----
    const PRESETS = {
        p1: { n: 3, A: [[20, 2, 6], [1, 20, 9], [2, -7, -20]], b: [28, -23, -57] },
        p2: { n: 3, A: [[28, 4, -1], [1, 3, 10], [2, 17, 4]], b: [32, 24, 35] },
        p3: { n: 3, A: [[10, 1, 1], [2, 10, 1], [2, 2, 10]], b: [12, 13, 14] }
    };
    presetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const preset = PRESETS[btn.dataset.preset];
            if (!preset) return;
            currentVarNames = defaultVarNames(preset.n);
            nSelect.value = String(preset.n);
            buildMatrixGrid(preset.n, preset);
            buildX0Grid(preset.n);
            hideError();
            clearParseStatus();
            equationsTextarea.value = '';
        });
    });

    // ---- Free-form Equation Parsing ----
    // Lets the user type equations in whatever variable names they like
    // (x, y, z / x1, x2, x3 / a, b, c ...) instead of only filling in a
    // bare coefficient grid. Parsing fills the matrix grid + X0 grid below,
    // which stay editable afterwards.
    function parseLinearExpression(expr) {
        let e = expr.replace(/\s+/g, '');
        if (e === '') return { terms: {}, constant: 0 };
        if (!/^[+-]/.test(e)) e = '+' + e;
        const tokenRe = /([+-])(\d*\.?\d*)([a-zA-Z_][a-zA-Z0-9_]*)?/g;
        const terms = {};
        let constant = 0;
        let matchedLen = 0;
        let m;
        while ((m = tokenRe.exec(e)) !== null) {
            if (m[0].length === 0) { tokenRe.lastIndex += 1; continue; }
            matchedLen += m[0].length;
            const sign = m[1] === '-' ? -1 : 1;
            const numStr = m[2];
            const varName = m[3];
            let coeff = (numStr === '' || numStr === undefined) ? 1 : parseFloat(numStr);
            if (isNaN(coeff)) throw new Error(`Could not read the number in "${m[0]}".`);
            coeff *= sign;
            if (varName) {
                terms[varName] = (terms[varName] || 0) + coeff;
            } else {
                constant += coeff;
            }
        }
        if (matchedLen !== e.length) {
            throw new Error(`Could not parse "${expr}". Use plain terms like "2.5x1 - 3y + 4 = 7".`);
        }
        return { terms, constant };
    }

    function parseEquationsText(text) {
        const rawLines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        if (rawLines.length === 0) throw new Error('Type at least one equation first.');

        const parsedEqs = rawLines.map(line => {
            const parts = line.split('=');
            if (parts.length !== 2) {
                throw new Error(`Each line needs exactly one "=" sign: "${line}"`);
            }
            const L = parseLinearExpression(parts[0]);
            const R = parseLinearExpression(parts[1]);
            const terms = { ...L.terms };
            Object.keys(R.terms).forEach(v => { terms[v] = (terms[v] || 0) - R.terms[v]; });
            const b = R.constant - L.constant;
            return { terms, b };
        });

        const varOrder = [];
        parsedEqs.forEach(eq => {
            Object.keys(eq.terms).forEach(v => { if (!varOrder.includes(v)) varOrder.push(v); });
        });

        const n = varOrder.length;
        if (n === 0) throw new Error('No variables were found in those equations.');
        if (n > 8) throw new Error('This tool supports up to 8 variables.');
        if (parsedEqs.length !== n) {
            throw new Error(`Found ${n} variable${n === 1 ? '' : 's'} (${varOrder.join(', ')}) but ${parsedEqs.length} equation${parsedEqs.length === 1 ? '' : 's'}. A solvable square system needs one equation per variable.`);
        }

        const A = parsedEqs.map(eq => varOrder.map(v => eq.terms[v] || 0));
        const b = parsedEqs.map(eq => eq.b);
        return { n, varNames: varOrder, A, b };
    }

    function clearParseStatus() {
        parseEqStatus.textContent = '';
        parseEqStatus.className = 'parse-eq-status';
    }

    parseEqBtn.addEventListener('click', () => {
        try {
            const result = parseEquationsText(equationsTextarea.value);
            currentVarNames = result.varNames;
            nSelect.value = String(result.n);
            buildMatrixGrid(result.n, { A: result.A, b: result.b });
            buildX0Grid(result.n);
            hideError();
            parseEqStatus.textContent = `Parsed ${result.n} equation${result.n === 1 ? '' : 's'} in ${result.varNames.join(', ')} \u2014 grid filled in below.`;
            parseEqStatus.className = 'parse-eq-status parse-eq-status-ok';
        } catch (err) {
            parseEqStatus.textContent = err.message;
            parseEqStatus.className = 'parse-eq-status parse-eq-status-error';
        }
    });

    // ---- KaTeX helper ----
    function renderKaTeX(latexStr, container, displayMode = false) {
        if (!container || !window.katex) { if (container) container.textContent = latexStr; return; }
        try {
            katex.render(latexStr, container, { throwOnError: false, displayMode });
        } catch (e) {
            container.textContent = latexStr;
        }
    }

    // ---- Form submission ----
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideError();

        const n = parseInt(nSelect.value, 10);
        const { A: Araw, b: braw } = readMatrix(n);
        const x0raw = readX0(n);

        const A = Araw.map(row => row.map(Number));
        const b = braw.map(Number);
        const x0 = x0raw.map(Number);

        if (A.some(row => row.some(v => isNaN(v))) || b.some(v => isNaN(v))) {
            showError('All matrix (A) and constant (b) entries must be valid numbers.');
            return;
        }
        if (x0.some(v => isNaN(v))) {
            showError('Initial guess entries must be valid numbers.');
            return;
        }

        const tol = parseFloat(tolInput.value);
        if (isNaN(tol) || tol <= 0) {
            showError('Tolerance must be a positive number (e.g. 0.0001).');
            return;
        }
        const maxIter = parseInt(maxIterInput.value, 10);
        if (isNaN(maxIter) || maxIter <= 0) {
            showError('Max iterations must be a positive integer.');
            return;
        }

        setLoading(true);
        try {
            const response = await fetch('/api/solve', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    method: methodInput.value,
                    A, b, x0,
                    var_names: currentVarNames.slice(0, n),
                    tolerance: tol,
                    max_iter: maxIter,
                    auto_rearrange: autoRearrangeInput.checked,
                    theme: currentTheme
                })
            });
            const result = await response.json();
            if (!response.ok || !result.success) {
                showError(result.error || 'Failed to solve the system.');
                resultsContainer.classList.add('hidden');
            } else {
                renderResults(result.data);
            }
        } catch (err) {
            showError('Network error occurred while connecting to the solver.');
            resultsContainer.classList.add('hidden');
        } finally {
            setLoading(false);
        }
    });

    function setLoading(isLoading) {
        solveBtn.disabled = isLoading;
        btnText.textContent = isLoading ? 'Solving...' : 'Solve System';
        btnSpinner.classList.toggle('hidden', !isLoading);
    }

    function showError(msg) {
        errorMessage.textContent = msg;
        errorBanner.classList.remove('hidden');
        errorBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    function hideError() {
        errorBanner.classList.add('hidden');
        errorMessage.textContent = '';
    }

    // Renders EVERY iteration's substitution work, exactly as worked in the
    // PDFs -- e.g. "Iteration - 4: x1^(4) = (1/20)(28 - 2y^(3) - 6z^(3)) = 0.5150".
    // Nothing here is capped or paginated: a 40-iteration run shows all 40.
    function renderIterationDetails(history, varNames) {
        iterationDetailList.innerHTML = '';

        const initial = history.find(h => h.iteration === 0);
        if (initial) {
            const block = document.createElement('div');
            block.className = 'iteration-block iteration-block-initial';
            block.innerHTML = `
                <div class="iteration-block-heading">
                    <span class="iteration-num">Initial Values (k = 0)</span>
                </div>
                <ul class="iteration-detail-steps code-font">
                    ${varNames.map((v, i) => `<li>${v}<sup>(0)</sup> = ${initial.x[i].toFixed(4)}</li>`).join('')}
                </ul>`;
            iterationDetailList.appendChild(block);
        }

        history.forEach(h => {
            if (h.iteration === 0) return;
            const block = document.createElement('div');
            block.className = 'iteration-block';
            const errText = h.error === null ? '\u2014' : h.error.toFixed(6);
            block.innerHTML = `
                <div class="iteration-block-heading">
                    <span class="iteration-num">Iteration ${h.iteration}</span>
                    <span class="iteration-err">max|\u0394x| = ${errText}</span>
                </div>
                <ul class="iteration-detail-steps code-font">
                    ${h.detail.map(line => `<li>${escapeHtml(line)}</li>`).join('')}
                </ul>`;
            iterationDetailList.appendChild(block);
        });
    }

    function escapeHtml(str) {
        const d = document.createElement('div');
        d.textContent = str;
        return d.innerHTML;
    }

    function renderResults(data) {
        hideError();
        const vars = data.var_names;

        resMethodTag.textContent = data.method_label;
        resExecTime.textContent = `${data.execution_time_ms} ms`;
        resValue.textContent = vars.map((v, i) => `${v} = ${data.final_x[i].toFixed(4)}`).join(',  ');

        resConverged.textContent = data.converged ? `Yes (iter ${data.convergence_iteration})` : 'Not within max iterations';
        resIterations.textContent = data.iterations_run;
        resTolerance.textContent = data.tolerance;
        resRearranged.textContent = data.rearranged ? `Yes (rows: ${data.permutation.map(p => p + 1).join(', ')})` : 'No';

        // Dominance card
        if (data.original_dominant) {
            dominanceNote.className = 'alert-card alert-info';
            dominanceNote.innerHTML = '<p class="alert-text">The system is already strictly diagonally dominant. No re-arrangement needed.</p>';
        } else if (data.rearranged) {
            dominanceNote.className = 'alert-card alert-info';
            dominanceNote.innerHTML = `<p class="alert-text">The original system was <strong>not</strong> strictly diagonally dominant. Rows were automatically re-arranged (new order: ${data.permutation.map(p => p + 1).join(', ')}) to satisfy the dominance condition below.</p>`;
        } else {
            dominanceNote.className = 'alert-card';
            dominanceNote.innerHTML = '<p class="alert-text">This system is not strictly diagonally dominant in any row arrangement. The iteration may still converge, but it is not guaranteed by the standard theorem.</p>';
        }

        const detailsToShow = data.final_details;
        dominanceTableBody.innerHTML = '';
        detailsToShow.forEach((d, idx) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="col-center">${idx + 1}</td>
                <td>${Math.abs(d.diag).toFixed(4)}</td>
                <td>${d.off_diag_sum.toFixed(4)}</td>
                <td class="col-center"><span class="tag-badge ${d.ok ? 'tag-good' : 'tag-bad'}">${d.ok ? 'Yes' : 'No'}</span></td>
            `;
            dominanceTableBody.appendChild(tr);
        });

        // Rewritten equations
        resRewriteList.innerHTML = '';
        data.rewrite_lines.forEach(line => {
            const li = document.createElement('li');
            li.textContent = line;
            resRewriteList.appendChild(li);
        });

        renderIterationDetails(data.history, vars);

        // Iteration table (dynamic columns per variable)
        let headHtml = '<tr><th class="col-center">Iter (k)</th>';
        vars.forEach(v => headHtml += `<th>${v}<sup>(k)</sup></th>`);
        headHtml += '<th>max|\u0394x|</th></tr>';
        iterationTableHead.innerHTML = headHtml;

        iterationTableBody.innerHTML = '';
        data.history.forEach(h => {
            const tr = document.createElement('tr');
            let rowHtml = `<td class="col-center">${h.iteration}</td>`;
            h.x.forEach(v => rowHtml += `<td>${v.toFixed(6)}</td>`);
            rowHtml += `<td>${h.error === null ? '\u2014' : h.error.toFixed(6)}</td>`;
            tr.innerHTML = rowHtml;
            iterationTableBody.appendChild(tr);
        });

        // Plot
        if (data.plot_b64) {
            graphCard.classList.remove('hidden');
            resPlotImg.src = data.plot_b64;
        } else {
            graphCard.classList.add('hidden');
        }

        resultsContainer.classList.remove('hidden');
        resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
});
