"""
Flask Application for ITERA - Iterative Linear System Solver
Provides web routes and API endpoints for Gauss-Jacobi and Gauss-Seidel methods.
"""

from flask import Flask, render_template, request, jsonify
import os

from linear_solver import solve, generate_convergence_plot

app = Flask(__name__)


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok'})


@app.route('/api/solve', methods=['POST'])
def solve_endpoint():
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({'success': False, 'error': 'No input data provided.'}), 400

        method = data.get('method', 'jacobi')
        theme = data.get('theme', 'dark')
        A = data.get('A')
        b = data.get('b')
        x0 = data.get('x0')
        tol_raw = data.get('tolerance', 0.0001)
        max_iter_raw = data.get('max_iter', 100)
        auto_rearrange = data.get('auto_rearrange', True)
        var_names = data.get('var_names')

        if not isinstance(A, list) or not A or not all(isinstance(r, list) for r in A):
            return jsonify({'success': False, 'error': 'Coefficient matrix A is required and must be a non-empty 2D array.'}), 400

        n = len(A)
        if any(len(r) != n for r in A):
            return jsonify({'success': False, 'error': f'Matrix A must be square ({n} x {n}). Check every row has {n} entries.'}), 400

        if not isinstance(b, list) or len(b) != n:
            return jsonify({'success': False, 'error': f'Constant vector b must have {n} entries, one per equation.'}), 400

        try:
            A = [[float(v) for v in row] for row in A]
            b = [float(v) for v in b]
        except (TypeError, ValueError):
            return jsonify({'success': False, 'error': 'All matrix and vector entries must be valid numbers.'}), 400

        if x0 is not None:
            try:
                x0 = [float(v) for v in x0]
            except (TypeError, ValueError):
                return jsonify({'success': False, 'error': 'Initial guess values must be valid numbers.'}), 400
            if len(x0) != n:
                return jsonify({'success': False, 'error': f'Initial guess must have {n} entries.'}), 400

        try:
            tol = float(tol_raw)
            if tol <= 0:
                raise ValueError
        except (TypeError, ValueError):
            return jsonify({'success': False, 'error': 'Tolerance must be a positive number.'}), 400

        try:
            max_iter = int(max_iter_raw)
            if max_iter <= 0:
                raise ValueError
        except (TypeError, ValueError):
            return jsonify({'success': False, 'error': 'Maximum iterations must be a positive integer.'}), 400
        max_iter = min(max_iter, 500)

        if method not in ('jacobi', 'gauss_seidel'):
            return jsonify({'success': False, 'error': "Method must be 'jacobi' or 'gauss_seidel'."}), 400

        if var_names is not None:
            if (not isinstance(var_names, list) or len(var_names) != n
                    or not all(isinstance(v, str) and v.strip() for v in var_names)
                    or len(set(var_names)) != n):
                return jsonify({'success': False, 'error': f'Variable names must be {n} unique, non-empty labels.'}), 400

        result = solve(A, b, method, x0=x0, tol=tol, max_iter=max_iter,
                        var_names=var_names, auto_rearrange=auto_rearrange)
        result['plot_b64'] = generate_convergence_plot(result['history'], result['var_names'], theme=theme)

        return jsonify({'success': True, 'data': result})

    except ValueError as ve:
        return jsonify({'success': False, 'error': str(ve)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': f'An error occurred during calculation: {str(e)}'}), 500


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3000))
    print(f"Starting ITERA Flask app on http://0.0.0.0:{port}")
    app.run(host='0.0.0.0', port=port, debug=True)
