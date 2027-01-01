# Entradas da qualidade Node e da coleta e execução Python no CI.
git_insumos_qualidade() {
  git "$@" -- src test scripts docs vendor .githooks .github .agents .codex .claude \
    AGENTS.md CLAUDE.md README.md package.json package-lock.json npm-shrinkwrap.json .npmrc eslint.config.js \
    .gitignore .gitattributes 'requirements*.txt' pyproject.toml ruff.toml .ruff.toml \
    pytest.ini .pytest.ini tox.ini setup.cfg conftest.py .node-version .nvmrc .python-version
}
