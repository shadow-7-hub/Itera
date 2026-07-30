"""
Iterative Linear System Solver Module
Implements Gauss-Jacobi and Gauss-Seidel iteration methods for solving AX = b,
following the standard academic derivation:
  1. Check / enforce strict diagonal dominance (row re-arrangement if needed)
  2. Rewrite each equation solved for x_i
  3. Iterate until successive approximations are (nearly) equal
No external numerical libraries are used (pure Python), matching the
"do it by hand, then automate it" spirit of the coursework.
"""

import itertools
import time
import base64


def is_strictly_diagonally_dominant(A):
    """
    Returns (is_dominant: bool, row_details: list of dict) for matrix A.
    Row i is dominant if sum_{j != i} |a_ij| < |a_ii|.
    """
    n = len(A)
    details = []
    dominant = True
    for i in range(n):
        diag = abs(A[i][i])
        off_sum = sum(abs(A[i][j]) for j in range(n) if j != i)
        row_ok = off_sum < diag
        if not row_ok:
            dominant = False
        details.append({
            'row': i,
            'diag': A[i][i],
            'off_diag_sum': off_sum,
            'ok': row_ok
        })
    return dominant, details


def find_dominant_arrangement(A, b):
    """
    Try to find a row permutation of (A, b) that is strictly diagonally
    dominant. Checks the identity ordering first (no unnecessary shuffling),
    then searches all row permutations for small n (n <= 8, otherwise skips
    the exhaustive search to avoid blowing up factorial time).
    Returns (A_new, b_new, permutation, found: bool).
    """
    n = len(A)
    identity = tuple(range(n))
    dominant, _ = is_strictly_diagonally_dominant(A)
    if dominant:
        return A, b, identity, True

    if n > 8:
        return A, b, identity, False

    for perm in itertools.permutations(range(n)):
        if perm == identity:
            continue
        A_try = [A[i] for i in perm]
        b_try = [b[i] for i in perm]
        dom, _ = is_strictly_diagonally_dominant(A_try)
        if dom:
            return A_try, b_try, perm, True

    return A, b, identity, False


def _format_num(v, dp=4):
    return f"{v:.{dp}f}"


def _build_rewrite_steps(A, b, var_names):
    """Step-2 style: x_i = (1/a_ii) * (b_i - sum_{j!=i} a_ij * x_j)"""
    n = len(A)
    lines = []
    for i in range(n):
        terms = []
        for j in range(n):
            if j == i:
                continue
            coeff = A[i][j]
            if coeff == 0:
                continue
            sign = '-' if coeff > 0 else '+'
            terms.append(f" {sign} {abs(coeff):g}{var_names[j]}")
        rhs = f"{b[i]:g}" + "".join(terms)
        lines.append(f"{var_names[i]} = (1 / {A[i][i]:g}) * ({rhs})")
    return lines


def solve(A, b, method, x0=None, tol=1e-4, max_iter=100, var_names=None,
          auto_rearrange=True):
    """
    Solves AX = b using 'jacobi' or 'gauss_seidel' iteration.
    Returns a result dict with full derivation, iteration history, and
    convergence info -- structured for direct JSON serialization.
    """
    start_time = time.perf_counter()
    n = len(A)
    if var_names is None:
        base = ['x', 'y', 'z', 'w', 'u', 'v', 'p', 'q']
        var_names = base[:n] if n <= len(base) else [f"x{i+1}" for i in range(n)]

    for row in A:
        if len(row) != n:
            raise ValueError("Coefficient matrix A must be square (n x n).")
    if len(b) != n:
        raise ValueError("Constant vector b must have the same length as A.")
    for i in range(n):
        if A[i][i] == 0:
            raise ValueError(
                f"Diagonal entry a_{i+1}{i+1} is zero. Re-arrange the equations "
                f"so no zero sits on the diagonal before iterating."
            )

    # Step 1: diagonal dominance check (and optional auto re-arrangement)
    original_dominant, original_details = is_strictly_diagonally_dominant(A)
    rearranged = False
    permutation = tuple(range(n))
    A_use, b_use = A, b
    final_dominant = original_dominant
    final_details = original_details

    if not original_dominant and auto_rearrange:
        A_try, b_try, perm, found = find_dominant_arrangement(A, b)
        if found and perm != tuple(range(n)):
            A_use, b_use = A_try, b_try
            permutation = perm
            rearranged = True
            final_dominant, final_details = is_strictly_diagonally_dominant(A_use)

    if x0 is None:
        x0 = [0.0] * n
    if len(x0) != n:
        raise ValueError("Initial guess vector must have length n.")

    rewrite_lines = _build_rewrite_steps(A_use, b_use, var_names)

    # Iteration loop
    x_prev = [float(v) for v in x0]
    history = [{'iteration': 0, 'x': list(x_prev), 'error': None, 'detail': []}]
    converged = False
    convergence_iteration = None

    for k in range(1, max_iter + 1):
        x_new = list(x_prev)
        detail_lines = []
        for i in range(n):
            s = 0.0
            terms_str = []
            for j in range(n):
                if j == i:
                    continue
                # Gauss-Seidel uses freshly updated x_new values for j < i;
                # Gauss-Jacobi always uses the previous full iterate.
                if method == 'gauss_seidel' and j < i:
                    xj = x_new[j]
                    tag = f"{var_names[j]}^({k})"
                else:
                    xj = x_prev[j]
                    tag = f"{var_names[j]}^({k-1})"
                s += A_use[i][j] * xj
                terms_str.append(f"{A_use[i][j]:g}\u00d7{tag}")
            val = (b_use[i] - s) / A_use[i][i]
            x_new[i] = val
            # Build a readable substitution line matching the PDF style
            detail_lines.append(
                f"{var_names[i]}^({k}) = (1/{A_use[i][i]:g}) \u00d7 ({b_use[i]:g} - " +
                " - ".join(terms_str if terms_str else ["0"]) +
                f") = {_format_num(val)}"
            )
        error = max(abs(x_new[i] - x_prev[i]) for i in range(n))
        history.append({
            'iteration': k,
            'x': list(x_new),
            'error': error,
            'detail': detail_lines
        })
        x_prev = x_new
        if error < tol:
            converged = True
            convergence_iteration = k
            break

    execution_time_ms = (time.perf_counter() - start_time) * 1000.0
    final_x = history[-1]['x']

    return {
        'method_label': "Gauss-Jacobi Method" if method == 'jacobi' else "Gauss-Seidel Method",
        'method': method,
        'n': n,
        'var_names': var_names,
        'A_original': A,
        'b_original': b,
        'A_used': A_use,
        'b_used': b_use,
        'original_dominant': original_dominant,
        'original_details': original_details,
        'rearranged': rearranged,
        'permutation': list(permutation),
        'final_dominant': final_dominant,
        'final_details': final_details,
        'rewrite_lines': rewrite_lines,
        'x0': x0,
        'tolerance': tol,
        'max_iter': max_iter,
        'history': history,
        'converged': converged,
        'convergence_iteration': convergence_iteration,
        'final_x': final_x,
        'iterations_run': history[-1]['iteration'],
        'execution_time_ms': round(execution_time_ms, 3),
        'plot_b64': None,  # filled in by app.py using generate_convergence_plot
    }


def generate_convergence_plot(history, var_names, theme='dark'):
    """
    Pure-Python SVG line chart: |error| per iteration on a log scale,
    plus per-variable convergence traces. No matplotlib/numpy required.
    """
    try:
        width, height = 800, 420
        margin_left, margin_right, margin_top, margin_bottom = 65, 40, 50, 50
        plot_w = width - margin_left - margin_right
        plot_h = height - margin_top - margin_bottom

        is_light = (theme == 'light')
        bg_color = "#ffffff" if is_light else "#121212"
        grid_color = "#e5e5e5" if is_light else "#262626"
        text_color = "#111111" if is_light else "#ffffff"
        text_sub_color = "#666666" if is_light else "#a3a3a3"
        axis_color = "#a1a1aa" if is_light else "#525252"
        point_fill = "#000000" if is_light else "#ffffff"
        point_stroke = "#ffffff" if is_light else "#000000"
        palette = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7", "#06b6d4", "#f97316", "#ec4899"]

        iters = [h['iteration'] for h in history if h['error'] is not None]
        errors = [h['error'] for h in history if h['error'] is not None]
        if not errors:
            return None

        import math as _m
        log_errors = [_m.log10(max(e, 1e-12)) for e in errors]
        min_x, max_x = min(iters), max(iters)
        if min_x == max_x:
            max_x = min_x + 1
        max_y = max(log_errors) + 0.3
        min_y = min(log_errors) - 0.3
        if max_y == min_y:
            max_y += 1

        def map_x(x):
            return margin_left + (x - min_x) / (max_x - min_x) * plot_w

        def map_y(y):
            return margin_top + (max_y - y) / (max_y - min_y) * plot_h

        parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%" height="100%" style="background-color:{bg_color};font-family:system-ui,sans-serif;">']
        parts.append(f'<rect width="{width}" height="{height}" fill="{bg_color}" rx="12"/>')

        for i in range(5):
            gx = margin_left + i * (plot_w / 4)
            val_x = min_x + i * (max_x - min_x) / 4
            parts.append(f'<line x1="{gx}" y1="{margin_top}" x2="{gx}" y2="{height-margin_bottom}" stroke="{grid_color}" stroke-width="1" stroke-dasharray="3 3"/>')
            parts.append(f'<text x="{gx}" y="{height-margin_bottom+20}" fill="{text_sub_color}" font-size="11" text-anchor="middle">{val_x:.0f}</text>')
        for j in range(5):
            gy = margin_top + j * (plot_h / 4)
            val_y = max_y - j * (max_y - min_y) / 4
            parts.append(f'<line x1="{margin_left}" y1="{gy}" x2="{width-margin_right}" y2="{gy}" stroke="{grid_color}" stroke-width="1" stroke-dasharray="3 3"/>')
            parts.append(f'<text x="{margin_left-10}" y="{gy+4}" fill="{text_sub_color}" font-size="11" text-anchor="end">10^{val_y:.1f}</text>')

        parts.append(f'<line x1="{margin_left}" y1="{height-margin_bottom}" x2="{width-margin_right}" y2="{height-margin_bottom}" stroke="{axis_color}" stroke-width="1.5"/>')
        parts.append(f'<line x1="{margin_left}" y1="{margin_top}" x2="{margin_left}" y2="{height-margin_bottom}" stroke="{axis_color}" stroke-width="1.5"/>')

        pts = [f"{map_x(iters[k]):.1f},{map_y(log_errors[k]):.1f}" for k in range(len(iters))]
        parts.append(f'<path d="M {" L ".join(pts)}" fill="none" stroke="{palette[0]}" stroke-width="2.5"/>')
        for k in range(len(iters)):
            px, py = map_x(iters[k]), map_y(log_errors[k])
            parts.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="4" fill="{point_fill}" stroke="{point_stroke}" stroke-width="1.5"/>')

        parts.append(f'<text x="{margin_left}" y="30" fill="{text_color}" font-size="14" font-weight="bold">Convergence: max|\u0394x| per Iteration (log scale)</text>')
        parts.append(f'<text x="{width-margin_right}" y="{height-15}" fill="{text_sub_color}" font-size="11" text-anchor="end">Iteration k</text>')
        parts.append('</svg>')

        svg_content = "".join(parts)
        b64_svg = base64.b64encode(svg_content.encode('utf-8')).decode('utf-8')
        return f"data:image/svg+xml;base64,{b64_svg}"
    except Exception as e:
        print("Convergence plot generation error:", e)
        return None
