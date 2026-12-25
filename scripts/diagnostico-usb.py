import argparse
import base64
import io
import json
import math
import sys
import time
import wave
from array import array

import numpy as np
import sounddevice as sd

DURACAO_MIN_MS = 250
DURACAO_MAX_MS = 120_000
BLOCO_MIN_MS = 20
BLOCO_MAX_MS = 1_000
AMOSTRAGEM_MIN_HZ = 8_000
AMOSTRAGEM_MAX_HZ = 192_000
PISO_DBFS = -120.0
# O PortAudio não implementa a leitura bloqueante nestas APIs: devolve sucesso sem áudio.
APIS_SEM_LEITURA_BLOQUEANTE = ("Windows DirectSound", "Windows WDM-KS")


def configurar_saida_utf8():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8")
            except (OSError, ValueError):
                pass


def calcular_dbfs(amplitude):
    if amplitude <= 0.0:
        return None
    db = 20.0 * math.log10(amplitude)
    return round(max(db, PISO_DBFS), 2)


def listar_entradas():
    apis = list(sd.query_hostapis())
    dispositivos = list(sd.query_devices())
    asio_disponivel = any("asio" in api["name"].lower() for api in apis)

    host_apis = [
        {
            "indice": idx,
            "nome": api["name"],
            "dispositivo_entrada_padrao": api.get("default_input_device"),
        }
        for idx, api in enumerate(apis)
    ]

    entradas = []
    for idx, dev in enumerate(dispositivos):
        canais = int(dev.get("max_input_channels", 0))
        if canais <= 0:
            continue
        api_idx = int(dev["hostapi"])
        api_info = apis[api_idx] if 0 <= api_idx < len(apis) else {"name": "desconhecida", "default_input_device": -1}
        entradas.append({
            "indice": idx,
            "nome": dev["name"],
            "api": api_info["name"],
            "api_indice": api_idx,
            "canais": canais,
            "taxa_padrao_hz": round(float(dev.get("default_samplerate", 0))),
            "padrao_api": idx == api_info.get("default_input_device"),
        })

    return {
        "resultado": "ok",
        "operacao": "listar",
        "biblioteca": "sounddevice",
        "asio_disponivel": asio_disponivel,
        "host_apis": host_apis,
        "entradas": entradas,
    }


def resolver_entrada(dispositivo_arg, api_filtro):
    apis = list(sd.query_hostapis())
    dispositivos = list(sd.query_devices())

    def montar(idx, dev):
        api_idx = int(dev["hostapi"])
        api_nome = apis[api_idx]["name"] if 0 <= api_idx < len(apis) else "desconhecida"
        return {
            "indice": idx,
            "nome": dev["name"],
            "api": api_nome,
            "canais": int(dev["max_input_channels"]),
            "taxa_padrao_hz": round(float(dev["default_samplerate"])),
        }

    if dispositivo_arg.isdigit():
        idx = int(dispositivo_arg)
        if idx < 0 or idx >= len(dispositivos):
            raise ValueError("dispositivo_nao_encontrado")
        dev = dispositivos[idx]
        if int(dev.get("max_input_channels", 0)) <= 0:
            raise ValueError("dispositivo_sem_entrada")
        info = montar(idx, dev)
        if api_filtro and api_filtro.lower() not in info["api"].lower():
            raise ValueError("api_incompativel_com_indice")
        return info

    termo = dispositivo_arg.strip().lower()
    if not termo:
        raise ValueError("dispositivo_invalido")

    candidatos = []
    for idx, dev in enumerate(dispositivos):
        if int(dev.get("max_input_channels", 0)) <= 0:
            continue
        info = montar(idx, dev)
        if api_filtro and api_filtro.lower() not in info["api"].lower():
            continue
        if termo in info["nome"].lower():
            candidatos.append(info)

    if not candidatos:
        raise ValueError("dispositivo_nao_encontrado")
    if len(candidatos) > 1:
        raise ValueError("dispositivo_ambiguo")
    return candidatos[0]


def formatar_barra(rms, largura=16):
    if rms <= 0.0:
        return "-" * largura
    db = max(-60.0, min(0.0, 20.0 * math.log10(rms)))
    preenchido = round(((db + 60.0) / 60.0) * largura)
    return "#" * preenchido + "-" * (largura - preenchido)


def imprimir_linha_ao_vivo(canais_indices, bloco):
    partes = []
    for pos, canal_num in enumerate(canais_indices):
        amostras = bloco[:, pos]
        rms = float(np.sqrt(np.mean(np.square(amostras, dtype=np.float64))))
        db = calcular_dbfs(rms)
        texto_db = f"{db:6.1f} dBFS" if db is not None else "  -inf dBFS"
        partes.append(f"Ch {canal_num} [{formatar_barra(rms)}] {texto_db}")
    print(" | ".join(partes), file=sys.stderr, flush=True)


def conferir_leitura(entrada):
    if entrada["api"] in APIS_SEM_LEITURA_BLOQUEANTE:
        raise ValueError("api_sem_leitura_bloqueante")


def medir_niveis(args):
    if not (DURACAO_MIN_MS <= args.duracao_ms <= DURACAO_MAX_MS):
        raise ValueError("duracao_fora_da_faixa")
    if not (BLOCO_MIN_MS <= args.bloco_ms <= BLOCO_MAX_MS):
        raise ValueError("bloco_fora_da_faixa")
    if args.amostragem is not None and not (AMOSTRAGEM_MIN_HZ <= args.amostragem <= AMOSTRAGEM_MAX_HZ):
        raise ValueError("amostragem_fora_da_faixa")

    entrada = resolver_entrada(args.dispositivo, args.api)
    conferir_leitura(entrada)
    total_canais = entrada["canais"]
    if args.canais is not None:
        try:
            canais_indices = [int(via) for via in args.canais.split(",")]
        except ValueError:
            raise ValueError("canais_invalidos") from None
        if len(canais_indices) != len(set(canais_indices)):
            raise ValueError("canais_invalidos")
    else:
        canais_indices = [args.canal] if args.canal is not None else list(range(1, total_canais + 1))
    if any(not 1 <= via <= total_canais for via in canais_indices):
        raise ValueError("canal_fora_da_faixa")

    sub_indices = [via - 1 for via in canais_indices]
    selecionar_no_driver_asio = entrada["api"].casefold() == "asio" and (
        args.canal is not None or args.canais is not None
    )
    configuracao_asio = sd.AsioSettings(channel_selectors=sub_indices) if selecionar_no_driver_asio else None

    taxa_hz = args.amostragem if args.amostragem is not None else entrada["taxa_padrao_hz"]
    tamanho_bloco = max(1, round(taxa_hz * (args.bloco_ms / 1000.0)))

    soma_quadrados = np.zeros(len(canais_indices), dtype=np.float64)
    picos = np.zeros(len(canais_indices), dtype=np.float64)
    total_quadros = 0
    overflows = 0
    interrompido = False

    prazo_s = args.duracao_ms / 1000.0

    with sd.InputStream(
        device=entrada["indice"],
        samplerate=taxa_hz,
        blocksize=tamanho_bloco,
        channels=len(canais_indices) if selecionar_no_driver_asio else total_canais,
        dtype="float32",
        extra_settings=configuracao_asio,
    ) as stream:
        inicio = time.monotonic()
        if args.ao_vivo:
            print(
                f"Medindo [{entrada['indice']}] {entrada['nome']} ({entrada['api']}, {taxa_hz} Hz) "
                f"- Ctrl+C para encerrar antes",
                file=sys.stderr,
                flush=True,
            )
        try:
            while (time.monotonic() - inicio) < prazo_s:
                bloco, overflowed = stream.read(tamanho_bloco)
                if overflowed:
                    overflows += 1
                if bloco.size == 0:
                    continue
                selecionado = bloco if selecionar_no_driver_asio else bloco[:, sub_indices]
                soma_quadrados += np.sum(np.square(selecionado, dtype=np.float64), axis=0)
                picos = np.maximum(picos, np.max(np.abs(selecionado), axis=0))
                total_quadros += selecionado.shape[0]
                if args.ao_vivo:
                    imprimir_linha_ao_vivo(canais_indices, selecionado)
        except KeyboardInterrupt:
            interrompido = True

    duracao_real_ms = round((time.monotonic() - inicio) * 1000.0)
    canais_resultado = []
    for pos, canal_num in enumerate(canais_indices):
        rms = math.sqrt(soma_quadrados[pos] / total_quadros) if total_quadros > 0 else 0.0
        pico = float(picos[pos])
        canais_resultado.append({
            "canal": canal_num,
            "rms": round(rms, 6),
            "pico": round(pico, 6),
            "rms_dbfs": calcular_dbfs(rms),
            "pico_dbfs": calcular_dbfs(pico),
        })

    return {
        "resultado": "ok",
        "operacao": "medir",
        "biblioteca": "sounddevice",
        "dispositivo": entrada,
        "formato": {
            "taxa_hz": int(taxa_hz),
            "canais_dispositivo": total_canais,
            "canais_medidos": canais_indices,
            "representacao": "float32",
            "bloco_quadros": tamanho_bloco,
        },
        "duracao_solicitada_ms": args.duracao_ms,
        "duracao_observada_ms": duracao_real_ms,
        "quadros_lidos": total_quadros,
        "descontinuidades": overflows,
        "interrompido": interrompido,
        "canais": canais_resultado,
    }


def capturar_trecho(args):
    """Captura uma via PCM16 delimitada. O envelope só deve trafegar pelo pipe do diagnóstico T2."""
    if args.listar or not args.dispositivo or not args.api or args.canal is None or args.ao_vivo:
        raise ValueError("origem_t2_incompleta")
    if args.amostragem not in (16000, 48000):
        raise ValueError("taxa_t2_invalida")
    if not (DURACAO_MIN_MS <= args.duracao_ms <= 30_000):
        raise ValueError("duracao_t2_invalida")
    if not (BLOCO_MIN_MS <= args.bloco_ms <= BLOCO_MAX_MS):
        raise ValueError("bloco_fora_da_faixa")
    entrada = resolver_entrada(args.dispositivo, args.api)
    conferir_leitura(entrada)
    total_canais = entrada["canais"]
    if not 1 <= args.canal <= total_canais:
        raise ValueError("canal_fora_da_faixa")

    selecionar_asio = entrada["api"].casefold() == "asio"
    configuracao = sd.AsioSettings(channel_selectors=[args.canal - 1]) if selecionar_asio else None
    canais_abertos = 1 if selecionar_asio else total_canais
    indice = 0 if selecionar_asio else args.canal - 1
    quadros = args.amostragem * args.duracao_ms // 1000
    por_bloco = args.amostragem * args.bloco_ms // 1000
    pcm = array("h")
    inicio = time.monotonic()
    try:
        with sd.RawInputStream(
            device=entrada["indice"],
            samplerate=args.amostragem,
            blocksize=por_bloco,
            channels=canais_abertos,
            dtype="int16",
            extra_settings=configuracao,
        ) as stream:
            if float(stream.samplerate) != args.amostragem:
                raise ValueError("formato_de_captura_invalido")
            print("captura_t2_aberta", file=sys.stderr, flush=True)
            while len(pcm) < quadros:
                quantidade = min(por_bloco, quadros - len(pcm))
                dados, perda = stream.read(quantidade)
                if perda:
                    raise ValueError("descontinuidade_de_captura")
                if len(dados) != quantidade * canais_abertos * 2:
                    raise ValueError("bloco_de_captura_incompleto")
                bloco = array("h")
                bloco.frombytes(bytes(dados))
                pcm.extend(bloco[indice::canais_abertos])
    except KeyboardInterrupt:
        raise ValueError("captura_interrompida") from None
    captura_ms = round((time.monotonic() - inicio) * 1000, 3)

    if sys.byteorder != "little":
        pcm.byteswap()
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav:
        wav.setparams((1, 2, args.amostragem, quadros, "NONE", "not compressed"))
        wav.writeframes(pcm.tobytes())
    return {
        "resultado": "ok",
        "dispositivo": entrada,
        "canal": args.canal,
        "taxa_hz": args.amostragem,
        "quadros": quadros,
        "captura_ms": captura_ms,
        "wav_base64": base64.b64encode(buffer.getvalue()).decode("ascii"),
    }


def main():
    configurar_saida_utf8()
    parser = argparse.ArgumentParser(description="Diagnóstico só de leitura para captura USB multicanal.")
    parser.add_argument("--wav-para-transcricao", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--listar", action="store_true", help="Listar backends e dispositivos de entrada")
    parser.add_argument("--dispositivo", help="Índice numérico ou nome exato/único do dispositivo")
    parser.add_argument("--api", help="Filtro opcional de API de áudio (ex: WASAPI, MME, WDM-KS)")
    parser.add_argument("--duracao-ms", type=int, default=5000, help="Duração da medição em ms (250..120000)")
    parser.add_argument("--bloco-ms", type=int, default=100, help="Tamanho do bloco em ms (20..1000)")
    parser.add_argument("--amostragem", type=int, default=None, help="Taxa de amostragem explícita em Hz")
    canais = parser.add_mutually_exclusive_group()
    canais.add_argument("--canal", type=int, help="Canal específico 1-based (padrão: todos)")
    canais.add_argument("--canais", help="Canais 1-based, separados por vírgula (ex.: 29,30)")
    parser.add_argument("--ao-vivo", action="store_true", help="Exibir medidores por canal no stderr")
    parser.add_argument("--json", action="store_true", help="Emitir saída em JSON")
    args = parser.parse_args()

    try:
        if args.wav_para_transcricao:
            resultado = capturar_trecho(args)
        elif args.listar:
            if args.dispositivo is not None:
                raise ValueError("listar_nao_aceita_dispositivo")
            resultado = listar_entradas()
        else:
            if not args.dispositivo:
                raise ValueError("dispositivo_obrigatorio")
            resultado = medir_niveis(args)
        print(json.dumps(resultado, ensure_ascii=False))
    except ValueError as erro:
        print(json.dumps({"resultado": "erro", "motivo": str(erro)}, ensure_ascii=False))
        sys.exit(1)
    except sd.PortAudioError:
        print(json.dumps({"resultado": "erro", "motivo": "falha_dispositivo_audio"}, ensure_ascii=False))
        sys.exit(1)
    except Exception:  # noqa: BLE001
        print(json.dumps({"resultado": "erro", "motivo": "erro_interno_diagnostico"}, ensure_ascii=False))
        sys.exit(1)


if __name__ == "__main__":
    main()
