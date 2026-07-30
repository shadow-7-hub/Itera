# ITERA — Iterative Linear System Solver

A web app for solving systems of linear equations **AX = b** using the
**Gauss-Jacobi** and **Gauss-Seidel** iterative methods.

Built to match the exact derivation style used in the coursework: strict
diagonal dominance check → automatic row re-arrangement when needed →
equations rewritten for each variable → iteration table → convergence plot.

## Features
- Gauss-Jacobi and Gauss-Seidel tabs
- Dynamic 2×2 to 5×5 system input
- Strict diagonal dominance check, with automatic row re-arrangement
- Step-by-step rewritten iteration formulas
- Full iteration table (per-variable values + max error each pass)
- Pure-Python SVG convergence plot (no numpy/matplotlib needed)
- Dark / light theme

## Run locally
```bash
pip install -r requirements.txt
python3 app.py
```
Then open http://localhost:3000

## Deploy
Configured for Vercel (`vercel.json`) using `@vercel/python`.

## Editing your info
Open `templates/index.html` and find the `EDIT-ME` comment block near the
bottom (inside the "About" modal) — replace the placeholder name, ID,
batch, department, and links with your own. Optionally drop a photo at
`static/profile.jpg`.
