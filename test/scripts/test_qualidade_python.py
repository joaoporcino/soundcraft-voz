import json
import os
from pathlib import Path
import subprocess
import sys
from textwrap import dedent


SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "qualidade-python.py"
TESTE = "test/test_efeito.py"


def git(raiz, *args):
    return subprocess.run(
        ["git", "-c", "user.name=Teste", "-c", "user.email=teste@example.invalid",
         "-c", f"core.hooksPath={raiz / '.git' / 'hooks-inativos'}", *args],
        cwd=raiz, check=True, stdin=subprocess.DEVNULL, capture_output=True, encoding="utf-8",
    ).stdout.strip()


def escrever(raiz, arquivo, texto):
    caminho = raiz / arquivo
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(dedent(texto).lstrip(), encoding="utf-8")


def referencia(cenario, arquivo=TESTE):
    return {"arquivo": arquivo, "cenario": cenario, "executor": "pytest"}


def configurar(raiz, codigo, criterios):
    raiz.mkdir()
    git(raiz, "init", "-q")
    escrever(raiz, ".gitignore", ".pytest_cache/\n__pycache__/\ntest/test_ignorado.py\n")
    escrever(raiz, TESTE, codigo)
    escrever(raiz, "docs/estado/estado.json", json.dumps({
        "entregas": [{"rastreabilidade": [{"testes": testes} for testes in criterios]}],
    }))
    git(raiz, "add", ".")
    git(raiz, "commit", "-qm", "Configura cenário")


def rodar(raiz, *args, **variaveis):
    return subprocess.run(
        [sys.executable, str(SCRIPT), *args], cwd=raiz, check=False,
        env={**os.environ, "PYTHONUTF8": "1", **variaveis},
        stdin=subprocess.DEVNULL, capture_output=True, encoding="utf-8",
    )


def relatorio(processo):
    return json.loads(processo.stdout.splitlines()[-1])


def test_aderencia_python_compara_ids_exatos_e_classifica_resultados(tmp_path):
    raiz = tmp_path / "repo"
    aprovado = referencia("test_variante[precisa]")
    configurar(raiz, r"""
        from pathlib import Path
        import pytest

        @pytest.mark.parametrize("caso", [1, 2], ids=["precisa", "alternativa"])
        def test_variante(caso):
            with Path("variantes.log").open("a", encoding="utf-8") as saida:
                saida.write(f"{caso}\n")

        def test_duplicado():
            pass

        @pytest.mark.skip(reason="fixture")
        def test_pulado():
            pass

        @pytest.mark.xfail(reason="fixture")
        def test_falha_esperada():
            assert False

        @pytest.mark.xfail(reason="fixture")
        def test_aprovado_inesperado():
            pass

        @pytest.fixture
        def encerrar():
            yield
            pytest.fail("valor-ficticio-que-deve-ficar-no-pytest")

        def test_teardown(encerrar):
            pass
    """, [
        [aprovado, referencia("test_variante"), referencia("test_duplicado"),
         referencia("test_pulado"), referencia("test_falha_esperada"),
         referencia("test_aprovado_inesperado"), referencia("test_teardown"),
         referencia("test_faltante", "test/test_ausente.py")],
        [aprovado],
    ])
    escrever(raiz, "test/conftest.py", """
        def pytest_collection_modifyitems(items):
            duplicado = next(item for item in items if item.name == "test_duplicado")
            items.append(duplicado)
    """)
    escrever(raiz, "test/novo_test.py", "def test_novo():\n    pass\n")
    escrever(raiz, "test/test_ignorado.py", "def test_ignorado():\n    assert False\n")
    escrever(raiz, "scripts/tradutor.py", "VALOR = 1\n")
    escrever(raiz, "fora.py", "PYTHON_FORA_DO_ESCOPO = True\n")

    escrever(raiz, "pytest.ini", "[pytest]\naddopts = --runxfail\n")
    processo = rodar(raiz, PYTEST_ADDOPTS="--runxfail -k nao_deve_filtrar")
    assert processo.returncode == 1, processo.stderr
    assert "valor-ficticio-que-deve-ficar-no-pytest" not in processo.stdout + processo.stderr
    prova = relatorio(processo)
    assert prova["formato"] == "soundcraft.aderencia-python.v1"
    assert prova["modo"] == "local"
    assert prova["revisao"] == git(raiz, "rev-parse", "HEAD")
    assert prova["estado"] == "pendencias"
    assert prova["arquivos"] == {
        "ruff": ["scripts/tradutor.py", "test/conftest.py", "test/novo_test.py", TESTE],
        "pytest": ["test/novo_test.py", TESTE],
    }
    assert {item["nodeid"]: item["estado"] for item in prova["cenarios"]} == {
        "test/test_ausente.py::test_faltante": "ausente",
        f"{TESTE}::test_aprovado_inesperado": "pulado",
        f"{TESTE}::test_duplicado": "duplicado",
        f"{TESTE}::test_falha_esperada": "pulado",
        f"{TESTE}::test_pulado": "pulado",
        f"{TESTE}::test_teardown": "falhou",
        f"{TESTE}::test_variante": "ausente",
        f"{TESTE}::test_variante[precisa]": "passou",
    }
    assert len(prova["cenarios"]) == 8
    assert (raiz / "variantes.log").read_text(encoding="utf-8").splitlines() == ["1", "2"]


def test_aderencia_python_recusa_referencia_pulada_com_suite_verde(tmp_path):
    raiz = tmp_path / "repo"
    configurar(raiz, """
        import pytest

        @pytest.mark.skip(reason="fixture")
        def test_pulado():
            pass
    """, [[referencia("test_pulado")]])
    processo = rodar(raiz)
    assert processo.returncode == 1, processo.stderr
    assert relatorio(processo)["cenarios"] == [{"nodeid": f"{TESTE}::test_pulado", "estado": "pulado"}]


def test_aderencia_python_ci_confere_checkout_sha_e_publica_resumo(tmp_path):
    raiz = tmp_path / "repo"
    configurar(raiz, "def test_efeito():\n    pass\n", [[referencia("test_efeito")]])
    base = git(raiz, "rev-parse", "HEAD")
    git(raiz, "commit", "--allow-empty", "-qm", "Muda a revisão")
    head = git(raiz, "rev-parse", "HEAD")
    git(raiz, "tag", "-a", "prova", "-m", "Tag anotada da prova")
    tag = git(raiz, "rev-parse", "prova")
    resumo = tmp_path / "resumo.md"

    processo = rodar(raiz, "--ci", GITHUB_SHA=tag, GITHUB_STEP_SUMMARY=str(resumo))
    assert processo.returncode == 0, processo.stderr
    prova = relatorio(processo)
    assert prova["modo"] == "ci"
    assert prova["revisao"] == head != tag
    assert prova["estado"] == "ok"
    assert prova["cenarios"] == [{"nodeid": f"{TESTE}::test_efeito", "estado": "passou"}]
    assert f"`{head}`" in resumo.read_text(encoding="utf-8")

    processo = rodar(raiz, "--ci", GITHUB_SHA=base)
    assert processo.returncode == 2
    assert "checkout diverge" in processo.stderr
    escrever(raiz, "scripts/novo.py", "NOVO = 1\n")
    processo = rodar(raiz, "--ci", GITHUB_SHA=head)
    assert processo.returncode == 2
    assert "checkout limpo" in processo.stderr
