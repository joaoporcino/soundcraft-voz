"""Executa a qualidade Python e relaciona a evidência aos cenários declarados."""

import argparse
from collections import Counter, defaultdict
from importlib.util import find_spec
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys

ESTADO = Path("docs/estado/estado.json")
SHA = re.compile(r"(?:[0-9a-f]{40}|[0-9a-f]{64})")
FASES = {"setup", "call", "teardown"}


def git(raiz, *argumentos):
    processo = subprocess.run(
        ["git", *argumentos], cwd=raiz, stdin=subprocess.DEVNULL, capture_output=True, check=False,
    )
    if processo.returncode:
        raise ValueError(f"Git não conseguiu executar {argumentos[0]}.")
    return processo.stdout.decode("utf-8")


def revisao(raiz, ci):
    head = git(raiz, "rev-parse", "--verify", "HEAD^{commit}").strip()
    if ci:
        sha = os.environ.get("GITHUB_SHA", "")
        if not SHA.fullmatch(sha):
            raise ValueError("O modo CI exige GITHUB_SHA válido.")
        esperada = git(raiz, "rev-parse", "--verify", "--end-of-options", f"{sha}^{{commit}}").strip()
        if head != esperada:
            raise ValueError("HEAD do checkout diverge de GITHUB_SHA.")
        if git(raiz, "status", "--porcelain=v1", "--untracked-files=all", "-z"):
            raise ValueError("O modo CI exige um checkout limpo.")
    return head


def inventariar(raiz):
    caminhos = git(raiz, "ls-files", "--cached", "--others", "--exclude-standard", "-z",
                   "--", "scripts/", "src/", "test/")
    ruff = []
    for arquivo in sorted(set(caminhos.split("\0"))):
        if not arquivo.endswith(".py"):
            continue
        local = raiz / arquivo
        if not local.resolve().is_relative_to(raiz):
            raise ValueError(f"Caminho Python fora do repositório: {arquivo}")
        if local.is_file():
            ruff.append(arquivo)
    testes = [
        arquivo for arquivo in ruff if arquivo.startswith("test/") and (
            PurePosixPath(arquivo).match("test_*.py") or PurePosixPath(arquivo).match("*_test.py")
        )
    ]
    if not testes:
        raise ValueError("Nenhum arquivo de teste Python no inventário.")
    return {"ruff": ruff, "pytest": testes}


def objetos(valor):
    if not isinstance(valor, list) or any(not isinstance(item, dict) for item in valor):
        raise ValueError("Lista de objetos inválida no estado da rastreabilidade.")
    return valor


def cenarios_declarados(raiz):
    estado = json.loads((raiz / ESTADO).read_text(encoding="utf-8"))
    entregas = objetos(estado.get("entregas") if isinstance(estado, dict) else None)
    nodeids = set()
    for entrega in entregas:
        for criterio in objetos(entrega.get("rastreabilidade", [])):
            locais = set()
            for teste in objetos(criterio.get("testes")):
                if teste.get("executor") != "pytest":
                    continue
                arquivo = teste.get("arquivo")
                cenario = teste.get("cenario")
                if (not isinstance(arquivo, str) or not arquivo.startswith("test/")
                        or not arquivo.endswith(".py") or "\\" in arquivo or ":" in arquivo
                        or any(parte in {"", ".", ".."} for parte in arquivo.split("/"))
                        or not isinstance(cenario, str) or not cenario.strip()
                        or cenario != cenario.strip() or cenario.startswith("::")
                        or "\n" in cenario or "\r" in cenario):
                    raise ValueError("Referência pytest inválida no estado estruturado.")
                nodeid = f"{arquivo}::{cenario}"
                if nodeid in locais:
                    raise ValueError(f"Referência pytest repetida no mesmo critério: {nodeid}")
                locais.add(nodeid)
            nodeids.update(locais)
    return sorted(nodeids)


class EvidenciaPytest:
    def __init__(self, esperados):
        self.esperados = set(esperados)
        self.coletados = Counter()
        self.fases = defaultdict(list)

    def pytest_collection_finish(self, session):
        self.coletados = Counter(item.nodeid for item in session.items)

    def pytest_runtest_logreport(self, report):
        if report.nodeid in self.esperados:
            self.fases[report.nodeid].append(report)

    def estado(self, nodeid):
        quantidade = self.coletados[nodeid]
        if quantidade == 0:
            return "ausente"
        if quantidade > 1:
            return "duplicado"
        fases = self.fases[nodeid]
        if any(fase.failed for fase in fases):
            return "falhou"
        if any(fase.skipped or hasattr(fase, "wasxfail") for fase in fases):
            return "pulado"
        if len(fases) == len(FASES) and {fase.when for fase in fases if fase.passed} == FASES:
            return "passou"
        return "falhou"


def publicar(relatorio):
    print(json.dumps(relatorio, sort_keys=True))
    resumo = os.environ.get("GITHUB_STEP_SUMMARY")
    if relatorio["modo"] == "ci" and resumo:
        totais = Counter(cenario["estado"] for cenario in relatorio["cenarios"])
        with open(resumo, "a", encoding="utf-8") as arquivo:
            arquivo.write(f"### Aderência Python\n\nRevisão testada `{relatorio['revisao']}`\n\n")
            arquivo.write(f"Resultado **{relatorio['estado']}**\n\n")
            for estado, total in sorted(totais.items()):
                arquivo.write(f"- {estado}: {total}\n")
            arquivo.write("\n")


def executar(raiz, ci):
    import pytest

    if find_spec("ruff") is None:
        raise ValueError("Ruff ausente no ambiente Python.")
    sha = revisao(raiz, ci)
    arquivos = inventariar(raiz)
    esperados = cenarios_declarados(raiz)
    prova = EvidenciaPytest(esperados)
    lint = subprocess.run(
        [sys.executable, "-m", "ruff", "check", "--", *arquivos["ruff"]],
        cwd=raiz, stdin=subprocess.DEVNULL, check=False,
    )
    testes = None
    if lint.returncode == 0:
        os.environ.pop("PYTEST_ADDOPTS", None)
        os.environ.pop("PYTEST_PLUGINS", None)
        os.environ["PYTEST_DISABLE_PLUGIN_AUTOLOAD"] = "1"
        testes = pytest.main(
            ["--rootdir", str(raiz), "-o", "addopts=", "--capture=fd", "--tb=no",
             "--show-capture=no", "--no-summary", "-rN", *arquivos["pytest"]],
            plugins=[prova],
        )
    cenarios = [{"nodeid": nodeid, "estado": prova.estado(nodeid)} for nodeid in esperados]
    operacional = lint.returncode not in {0, 1} or testes in {
        pytest.ExitCode.INTERNAL_ERROR, pytest.ExitCode.USAGE_ERROR,
    }
    falhou = lint.returncode != 0 or testes != pytest.ExitCode.OK or any(
        cenario["estado"] != "passou" for cenario in cenarios
    )
    publicar({
        "formato": "soundcraft.aderencia-python.v1",
        "modo": "ci" if ci else "local",
        "revisao": sha,
        "arquivos": arquivos,
        "cenarios": cenarios,
        "estado": "erro_operacional" if operacional else "pendencias" if falhou else "ok",
    })
    return 2 if operacional else 1 if falhou else 0


def principal():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ci", action="store_true")
    argumentos = parser.parse_args()
    try:
        return executar(Path.cwd().resolve(), argumentos.ci)
    except (ImportError, OSError, ValueError) as erro:
        print(f"Erro na qualidade Python: {erro}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(principal())
