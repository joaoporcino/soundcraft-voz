---
nome: "Mapa gerado dos contratos"
resumo: "Diagrama gerado dos contratos de domínio, componentes e persistência com referências declaradas."
status: "em_construcao"
ultima_alteracao: "2027-01-01"
links_referencia: ["formato.md"]
---
# Mapa gerado dos contratos

Gere esta vista com `npm run docs:map`. As setas indicam referências declaradas. Os campos, inclusive embutidos, são listados abaixo com os tipos registrados. Consulte os contratos de origem para cardinalidade, restrições e pendências.

```mermaid
flowchart LR
  subgraph n1ea2879ecf77a245["implementado"]
    nb2f51f74b9757b0f["integracao.adapter_whisper_local"]
    na9db6054ba89c6b4["modelo.observacoes_governanca"]
  end
  subgraph nc65683b924a4a1f8["implementado_json"]
    n587bfde8e4903ac3["modelo.conexao_portas"]
  end
  subgraph n6bc4bdbf7fc88968["persistido"]
    n771bc753a9670bd0["cadastro.equipment"]
  end
  subgraph na5bd9745501a22f5["proposto"]
    nd432ae96465363d2["integracao.adapter_parakeet_local"]
    nc50ebcbcaf3925e8["integracao.analisador_espectral"]
    ne06175cedb090893["integracao.transcritor_audio"]
    nd13a23e2432418cc["modelo.adapter_jev_interpretacao"]
    nf061449bd6958b9b["modelo.aviso_microfonia"]
    na5e8d3947f3dc341["modelo.banda_equalizacao"]
    n1c042b779207106a["modelo.cadastro_instalacao"]
    n8af7abb5ea51df5d["modelo.cadastros_locais_json"]
    n8f434f15e56a4898["modelo.canal"]
    n6a9166d572a9d52a["modelo.canal_captura"]
    ndeb22a3592593abf["modelo.capacidade_mesa"]
    nb1dc550a011e24d2["modelo.colecao_configuracoes_mesa"]
    n307de46997c145e4["modelo.compressor"]
    n2382a9e107c54d23["modelo.conexao_mesa"]
    n61d1ca640319ebf9["modelo.configuracao_salva_mesa"]
    nb919efd8d7b4871d["modelo.conjunto_equipamentos"]
    nbc1bbdbf82ab7fff["modelo.consentimento_gravacao"]
    n91b14b2df30c017b["modelo.de_esser"]
    n6e4e45723985a85f["modelo.entrada_audio_sistema"]
    nad1e925c2cbcf597["modelo.entrada_digital"]
    n0ffafd68bf446493["modelo.entrada_usb_mesa"]
    n23694e1709c76154["modelo.envio"]
    nd6c5fb66ec8d646d["modelo.equalizador_grafico"]
    n3d4e840e917b3290["modelo.equalizador_parametrico"]
    n3f4a94c555a401e6["modelo.equipamento"]
    nff6d64a3065c2b09["modelo.equipamento_conector"]
    n2f2e850d333b9c85["modelo.equipamento_entrada"]
    n62e78c85b41f60a9["modelo.equipamento_mesa"]
    n4964be797c7bfab7["modelo.equipamento_saida"]
    nbbed9a3971f0bc12["modelo.equipe"]
    n5e5fbde736082aa5["modelo.escolha_retorno_local"]
    nbc304ade21281f3e["modelo.escolhas_registro_voz"]
    nda444c1b76c24326["modelo.etapa_evento"]
    n7e0f9265a8f523f9["modelo.evento"]
    nbc92d67980009ac9["modelo.evidencia_comissionamento_envio"]
    n632ae0898f9f308a["modelo.executor_operacoes_autorizadas"]
    n4446358a131a0974["modelo.exposicao_operacao_cli"]
    n4b750cb1872607e4["modelo.filtro_passa_altas"]
    n6f3f82f5ab247c73["modelo.filtro_passa_baixas"]
    ned1aeb2ed796ee2e["modelo.gate"]
    n6da79bbc072d726e["modelo.grupo_automix"]
    n6cf9b1460ba8035f["modelo.grupo_mute"]
    n82de8409dd5d7fda["modelo.grupo_vca"]
    n2216e9103b04fffa["modelo.grupo_visualizacao"]
    n642a82bd6f622fd7["modelo.harness_capacidades_adapter"]
    nf8706a479a42e027["modelo.harness_catalogo"]
    n633f233ed63384bd["modelo.harness_contexto"]
    n09dc3c6ecbb8c4a7["modelo.harness_pedido"]
    n2c8bed2d85d45745["modelo.harness_projecao_loop"]
    n804e4f9972f09937["modelo.harness_resultado"]
    n9d0c703393521579["modelo.interface_captura_audio"]
    n9adb65af239f7526["modelo.interface_operacao_terminal"]
    n834431267ad0ce02["modelo.ocorrencia_evento"]
    n01e8aafa6d62d7db["modelo.origem_captura_voz"]
    ndb8b7298954bb80b["modelo.origem_voz_microfone_mesa"]
    nef5d1b11a0f568aa["modelo.papel"]
    n1e6b8677603f03e3["modelo.participante_evento"]
    n681cfc9f8365b59c["modelo.patch_mesa_cadastrado"]
    n3a5d2e2757f753dd["modelo.pedido_mute_contribuicoes"]
    nd2816cd5b78e16bf["modelo.permissao"]
    ne77a00e4d83f5238["modelo.pessoa"]
    nacd05de5d1e38e53["modelo.porta_controle_mesa"]
    nd65345350f0a5cf2["modelo.preset"]
    nd199f4c0fbd1ca1f["modelo.processador_efeito"]
    ncd551194d3871f14["modelo.projecao_observacoes_mesa"]
    n94dc80f860d04fdf["modelo.referencia_preset_externo"]
    n6721dd1a63bab21f["modelo.registro_cadastro_voz"]
    ndca8eb94bab7ca17["modelo.registro_comando_voz"]
    n3addb8434d6ff3a4["modelo.registro_operacional"]
    n93948b8d663e29ea["modelo.registro_troca_evento"]
    nee6f3401e0db7ad7["modelo.regra_acesso"]
    n11d953b28356f93a["modelo.relatorio_aderencia"]
    n94149501c6fbe04d["modelo.resultado_operacao"]
    nb945d687798385ad["modelo.roteamento_mesa"]
    n152e31c909ef8efc["modelo.saida_digital"]
    nc4b30b828488f408["modelo.selecao_manual_evento"]
    n8994aac55bef6304["modelo.solicitacao_operacao"]
    ne69c7309db6bae78["modelo.subgrupo_audio"]
    n458309929625a383["modelo.sugestao_equalizacao"]
    n11e0677d59a7bd0d["modelo.uso_equipamento_evento"]
    n28de7c2e53e442c3["modelo.via_interna"]
    n5f28d768cc84fdb6["modelo.vinculo_entrada"]
    n83bbe42c3101015d["modelo.vinculo_entrada_computador"]
    n61220dc9413cf070["modelo.vinculo_estereo"]
    ne24c657293c56d5b["modelo.vinculo_pessoa_preset"]
    nefec5b93f2ad4919["modelo.vinculo_retorno"]
    n9bbf72e0c07478b8["piloto.configuracao"]
    nff96a25dae6e687e["piloto.escolha_comando_resultado"]
    ne548ccb4f489d9ac["piloto.sessao_retorno_texto"]
  end
  subgraph nf4413d5b8b37e17b["substituido"]
    nb76facc9392b6267["modelo.confirmacao_operacao"]
  end
  nd432ae96465363d2 -. "entidade" .-> ne06175cedb090893
  nb2f51f74b9757b0f -. "entidade" .-> ne06175cedb090893
  nd13a23e2432418cc -. "entidade" .-> n642a82bd6f622fd7
  nd13a23e2432418cc -. "entidade" .-> nf8706a479a42e027
  nd13a23e2432418cc -. "entidade" .-> n633f233ed63384bd
  nd13a23e2432418cc -. "entidade" .-> n09dc3c6ecbb8c4a7
  nd13a23e2432418cc -. "entidade" .-> n804e4f9972f09937
  na5e8d3947f3dc341 -. "entidade" .-> n3d4e840e917b3290
  n1c042b779207106a -. "entidade" .-> n587bfde8e4903ac3
  n1c042b779207106a -. "entidade" .-> n62e78c85b41f60a9
  n8af7abb5ea51df5d -. "entidade" .-> n1c042b779207106a
  n8af7abb5ea51df5d -. "entidade" .-> n7e0f9265a8f523f9
  n8f434f15e56a4898 -. "entidade" .-> n307de46997c145e4
  n8f434f15e56a4898 -. "entidade" .-> n91b14b2df30c017b
  n8f434f15e56a4898 -. "entidade" .-> nad1e925c2cbcf597
  n8f434f15e56a4898 -. "entidade" .-> n23694e1709c76154
  n8f434f15e56a4898 -. "entidade" .-> n3d4e840e917b3290
  n8f434f15e56a4898 -. "entidade" .-> n62e78c85b41f60a9
  n8f434f15e56a4898 -. "entidade" .-> n4b750cb1872607e4
  n8f434f15e56a4898 -. "entidade" .-> n6f3f82f5ab247c73
  n8f434f15e56a4898 -. "entidade" .-> ned1aeb2ed796ee2e
  n8f434f15e56a4898 -. "entidade" .-> nd199f4c0fbd1ca1f
  n8f434f15e56a4898 -. "entidade" .-> n61220dc9413cf070
  n6a9166d572a9d52a -. "entidade" .-> n8f434f15e56a4898
  n6a9166d572a9d52a -. "entidade" .-> n6e4e45723985a85f
  ndeb22a3592593abf -. "entidade" .-> n62e78c85b41f60a9
  nb1dc550a011e24d2 -. "entidade" .-> n61d1ca640319ebf9
  nb1dc550a011e24d2 -. "entidade" .-> n62e78c85b41f60a9
  n307de46997c145e4 -. "entidade" .-> n8f434f15e56a4898
  n2382a9e107c54d23 -. "entidade" .-> n62e78c85b41f60a9
  n587bfde8e4903ac3 -. "entidade" .-> n3f4a94c555a401e6
  n61d1ca640319ebf9 -. "entidade" .-> n62e78c85b41f60a9
  n61d1ca640319ebf9 -. "entidade" .-> n7e0f9265a8f523f9
  nb919efd8d7b4871d -. "entidade" .-> n3f4a94c555a401e6
  n91b14b2df30c017b -. "entidade" .-> n8f434f15e56a4898
  n6e4e45723985a85f -. "entidade" .-> n6a9166d572a9d52a
  n6e4e45723985a85f -. "entidade" .-> n3f4a94c555a401e6
  nad1e925c2cbcf597 -. "entidade" .-> n8f434f15e56a4898
  nad1e925c2cbcf597 -. "entidade" .-> n62e78c85b41f60a9
  n0ffafd68bf446493 -. "entidade" .-> n6e4e45723985a85f
  n0ffafd68bf446493 -. "entidade" .-> n3f4a94c555a401e6
  n23694e1709c76154 -. "entidade" .-> n8f434f15e56a4898
  n23694e1709c76154 -. "entidade" .-> n152e31c909ef8efc
  nd6c5fb66ec8d646d -. "entidade" .-> n152e31c909ef8efc
  n3d4e840e917b3290 -. "entidade" .-> na5e8d3947f3dc341
  n3d4e840e917b3290 -. "entidade" .-> n8f434f15e56a4898
  nff6d64a3065c2b09 -. "entidade" .-> n3f4a94c555a401e6
  n2f2e850d333b9c85 -. "entidade" .-> n3f4a94c555a401e6
  n62e78c85b41f60a9 -. "entidade" .-> n8f434f15e56a4898
  n62e78c85b41f60a9 -. "entidade" .-> ndeb22a3592593abf
  n62e78c85b41f60a9 -. "entidade" .-> nad1e925c2cbcf597
  n62e78c85b41f60a9 -. "entidade" .-> n23694e1709c76154
  n62e78c85b41f60a9 -. "entidade" .-> n3f4a94c555a401e6
  n62e78c85b41f60a9 -. "entidade" .-> n6da79bbc072d726e
  n62e78c85b41f60a9 -. "entidade" .-> n6cf9b1460ba8035f
  n62e78c85b41f60a9 -. "entidade" .-> n82de8409dd5d7fda
  n62e78c85b41f60a9 -. "entidade" .-> n2216e9103b04fffa
  n62e78c85b41f60a9 -. "entidade" .-> nb945d687798385ad
  n62e78c85b41f60a9 -. "entidade" .-> n152e31c909ef8efc
  n62e78c85b41f60a9 -. "entidade" .-> ne69c7309db6bae78
  n62e78c85b41f60a9 -. "entidade" .-> n61220dc9413cf070
  n4964be797c7bfab7 -. "entidade" .-> n3f4a94c555a401e6
  nbbed9a3971f0bc12 -. "entidade" .-> nef5d1b11a0f568aa
  nbbed9a3971f0bc12 -. "entidade" .-> ne77a00e4d83f5238
  n5e5fbde736082aa5 -. "entidade" .-> n1c042b779207106a
  n5e5fbde736082aa5 -. "entidade" .-> ne77a00e4d83f5238
  nda444c1b76c24326 -. "entidade" .-> n61d1ca640319ebf9
  nda444c1b76c24326 -. "entidade" .-> n7e0f9265a8f523f9
  nda444c1b76c24326 -. "entidade" .-> n1e6b8677603f03e3
  n7e0f9265a8f523f9 -. "entidade" .-> n3f4a94c555a401e6
  n7e0f9265a8f523f9 -. "entidade" .-> nbbed9a3971f0bc12
  n7e0f9265a8f523f9 -. "entidade" .-> nda444c1b76c24326
  n7e0f9265a8f523f9 -. "entidade" .-> nef5d1b11a0f568aa
  n7e0f9265a8f523f9 -. "entidade" .-> n1e6b8677603f03e3
  n7e0f9265a8f523f9 -. "entidade" .-> n11e0677d59a7bd0d
  n632ae0898f9f308a -. "entidade" .-> nd2816cd5b78e16bf
  n632ae0898f9f308a -. "entidade" .-> nee6f3401e0db7ad7
  n4446358a131a0974 -. "entidade" .-> n632ae0898f9f308a
  n4b750cb1872607e4 -. "entidade" .-> n8f434f15e56a4898
  n6f3f82f5ab247c73 -. "entidade" .-> n8f434f15e56a4898
  ned1aeb2ed796ee2e -. "entidade" .-> n8f434f15e56a4898
  n6da79bbc072d726e -. "entidade" .-> n8f434f15e56a4898
  n6da79bbc072d726e -. "entidade" .-> n62e78c85b41f60a9
  n6cf9b1460ba8035f -. "entidade" .-> n8f434f15e56a4898
  n6cf9b1460ba8035f -. "entidade" .-> n62e78c85b41f60a9
  n82de8409dd5d7fda -. "entidade" .-> n8f434f15e56a4898
  n82de8409dd5d7fda -. "entidade" .-> n62e78c85b41f60a9
  n2216e9103b04fffa -. "entidade" .-> n8f434f15e56a4898
  n2216e9103b04fffa -. "entidade" .-> n62e78c85b41f60a9
  n633f233ed63384bd -. "entidade" .-> n8f434f15e56a4898
  n633f233ed63384bd -. "entidade" .-> n23694e1709c76154
  n633f233ed63384bd -. "entidade" .-> n3f4a94c555a401e6
  n633f233ed63384bd -. "entidade" .-> n62e78c85b41f60a9
  n633f233ed63384bd -. "entidade" .-> nda444c1b76c24326
  n633f233ed63384bd -. "entidade" .-> n7e0f9265a8f523f9
  n633f233ed63384bd -. "entidade" .-> n1e6b8677603f03e3
  n633f233ed63384bd -. "entidade" .-> n152e31c909ef8efc
  n633f233ed63384bd -. "entidade" .-> n11e0677d59a7bd0d
  n09dc3c6ecbb8c4a7 -. "entidade" .-> n01e8aafa6d62d7db
  n2c8bed2d85d45745 -. "entidade" .-> nf8706a479a42e027
  n2c8bed2d85d45745 -. "entidade" .-> n633f233ed63384bd
  n9d0c703393521579 -. "entidade" .-> n6a9166d572a9d52a
  n9d0c703393521579 -. "entidade" .-> n6e4e45723985a85f
  n9d0c703393521579 -. "entidade" .-> n01e8aafa6d62d7db
  n9adb65af239f7526 -. "entidade" .-> n632ae0898f9f308a
  n834431267ad0ce02 -. "entidade" .-> n7e0f9265a8f523f9
  n01e8aafa6d62d7db -. "entidade" .-> n7e0f9265a8f523f9
  ndb8b7298954bb80b -. "entidade" .-> n6a9166d572a9d52a
  ndb8b7298954bb80b -. "entidade" .-> n01e8aafa6d62d7db
  ndb8b7298954bb80b -. "entidade" .-> n11e0677d59a7bd0d
  nef5d1b11a0f568aa -. "entidade" .-> nee6f3401e0db7ad7
  n1e6b8677603f03e3 -. "entidade" .-> n7e0f9265a8f523f9
  n1e6b8677603f03e3 -. "entidade" .-> nef5d1b11a0f568aa
  n1e6b8677603f03e3 -. "entidade" .-> ne77a00e4d83f5238
  n681cfc9f8365b59c -. "entidade" .-> n2382a9e107c54d23
  n681cfc9f8365b59c -. "entidade" .-> n62e78c85b41f60a9
  n681cfc9f8365b59c -. "entidade" .-> nb945d687798385ad
  n3a5d2e2757f753dd -. "entidade" .-> n8f434f15e56a4898
  n3a5d2e2757f753dd -. "entidade" .-> n23694e1709c76154
  n3a5d2e2757f753dd -. "entidade" .-> n62e78c85b41f60a9
  n3a5d2e2757f753dd -. "entidade" .-> n152e31c909ef8efc
  ne77a00e4d83f5238 -. "entidade" .-> n3f4a94c555a401e6
  ne77a00e4d83f5238 -. "entidade" .-> nef5d1b11a0f568aa
  nacd05de5d1e38e53 -. "entidade" .-> n8f434f15e56a4898
  nacd05de5d1e38e53 -. "entidade" .-> ndeb22a3592593abf
  nacd05de5d1e38e53 -. "entidade" .-> n62e78c85b41f60a9
  nacd05de5d1e38e53 -. "entidade" .-> n152e31c909ef8efc
  nd65345350f0a5cf2 -. "entidade" .-> n61d1ca640319ebf9
  nd65345350f0a5cf2 -. "entidade" .-> n94dc80f860d04fdf
  nd65345350f0a5cf2 -. "entidade" .-> ne24c657293c56d5b
  nd199f4c0fbd1ca1f -. "entidade" .-> n8f434f15e56a4898
  nd199f4c0fbd1ca1f -. "entidade" .-> n23694e1709c76154
  n94dc80f860d04fdf -. "entidade" .-> n62e78c85b41f60a9
  n94dc80f860d04fdf -. "entidade" .-> nd65345350f0a5cf2
  nee6f3401e0db7ad7 -. "entidade" .-> n7e0f9265a8f523f9
  nee6f3401e0db7ad7 -. "entidade" .-> nef5d1b11a0f568aa
  nee6f3401e0db7ad7 -. "entidade" .-> nd2816cd5b78e16bf
  nb945d687798385ad -. "entidade" .-> n8f434f15e56a4898
  nb945d687798385ad -. "entidade" .-> nad1e925c2cbcf597
  nb945d687798385ad -. "entidade" .-> n62e78c85b41f60a9
  nb945d687798385ad -. "entidade" .-> n152e31c909ef8efc
  n152e31c909ef8efc -. "entidade" .-> nd6c5fb66ec8d646d
  n152e31c909ef8efc -. "entidade" .-> n62e78c85b41f60a9
  nc4b30b828488f408 -. "entidade" .-> n7e0f9265a8f523f9
  ne69c7309db6bae78 -. "entidade" .-> n8f434f15e56a4898
  ne69c7309db6bae78 -. "entidade" .-> n62e78c85b41f60a9
  ne69c7309db6bae78 -. "entidade" .-> n152e31c909ef8efc
  n11e0677d59a7bd0d -. "entidade" .-> n3f4a94c555a401e6
  n11e0677d59a7bd0d -. "entidade" .-> n7e0f9265a8f523f9
  n11e0677d59a7bd0d -. "entidade" .-> n1e6b8677603f03e3
  n28de7c2e53e442c3 -. "entidade" .-> nff6d64a3065c2b09
  n5f28d768cc84fdb6 -. "entidade" .-> n1c042b779207106a
  n5f28d768cc84fdb6 -. "entidade" .-> n3f4a94c555a401e6
  n5f28d768cc84fdb6 -. "entidade" .-> n681cfc9f8365b59c
  n83bbe42c3101015d -. "entidade" .-> n6a9166d572a9d52a
  n83bbe42c3101015d -. "entidade" .-> n6e4e45723985a85f
  n83bbe42c3101015d -. "entidade" .-> ne77a00e4d83f5238
  n61220dc9413cf070 -. "entidade" .-> n8f434f15e56a4898
  n61220dc9413cf070 -. "entidade" .-> n152e31c909ef8efc
  ne24c657293c56d5b -. "entidade" .-> ne77a00e4d83f5238
  ne24c657293c56d5b -. "entidade" .-> nd65345350f0a5cf2
  nefec5b93f2ad4919 -. "entidade" .-> n3f4a94c555a401e6
  ne548ccb4f489d9ac -. "entidade" .-> n633f233ed63384bd
  ne548ccb4f489d9ac -. "entidade" .-> nee6f3401e0db7ad7
  ne548ccb4f489d9ac -. "entidade" .-> n9bbf72e0c07478b8
```

## Campos por contrato

| Contrato | Estado | Campos e tipos declarados |
| --- | --- | --- |
| [cadastro.equipment](equipamentos/equipamento.md) | persistido | id: INTEGER<br>name: TEXT<br>kind: TEXT<br>color: TEXT<br>wireless: INTEGER<br>capsule: TEXT<br>model: TEXT |
| [integracao.adapter_parakeet_local](../integracoes/adapters/parakeet.md) | proposto | python: caminho local<br>modelo: caminho local<br>prazoCargaMs: inteiro positivo em ms<br>prazoMs: inteiro positivo em ms |
| [integracao.adapter_whisper_local](../integracoes/adapters/whisper.md) | implementado | modelo: caminho local<br>dispositivoProcessamento: texto<br>precisao: texto<br>idioma: texto<br>parametrosReconhecimento: configuração interna |
| [integracao.analisador_espectral](../integracoes/analisador-espectral.md) | proposto | arquivo: texto<br>taxaHz: numero<br>canal: numero<br>duracaoS: numero<br>signal: AbortSignal ou ausente |
| [integracao.transcritor_audio](../integracoes/transcritor-audio.md) | proposto | solicitacao: texto<br>audio: payload opaco<br>origem: referencia opaca<br>consentimento: booleano<br>signal: AbortSignal ou ausente<br>idioma: texto ou ausente<br>contexto: lista de termos ou ausente<br>resultado: variante fechada |
| [modelo.adapter_jev_interpretacao](../integracoes/adapters/jev.md) | proposto | configuracao: objeto<br>configuracao.modelo: texto<br>configuracao.endpoint: texto<br>configuracao.credencial: referencia secreta<br>configuracao.prazo_ms: inteiro<br>configuracao.estrategia: texto<br>configuracao.limites: objeto<br>solicitacao: objeto<br>solicitacao.pedido: modelo.harness_pedido<br>solicitacao.contexto: modelo.harness_contexto<br>solicitacao.catalogo: modelo.harness_catalogo<br>solicitacao.capacidades: modelo.harness_capacidades_adapter<br>solicitacao.cancelamento: sinal local<br>projecao: objeto<br>opcoes: tabela local<br>resposta: modelo.harness_resultado<br>metadados: objeto |
| [modelo.aviso_microfonia](analise/aviso-microfonia.md) | proposto | frequenciaHz: numero<br>tendencia: texto<br>crescimentoDbPorS: numero |
| [modelo.banda_equalizacao](mesa/processamentos/banda-equalizacao.md) | proposto | codigo: texto<br>frequenciaHz: numero<br>ganhoDb: numero<br>q: numero<br>tipo: texto |
| [modelo.cadastro_instalacao](../aplicacao/cadastro-instalacao.md) | proposto | formato: texto<br>estado: texto<br>mesa: objeto<br>equipamentos: lista<br>conexoesPortas: lista<br>fontesNoMixer: lista<br>retornosDeOuvido: lista<br>musicos: lista<br>escolhasRetorno: lista<br>cadastros: objeto<br>referencias: objeto<br>pendencias: lista |
| [modelo.cadastros_locais_json](../aplicacao/cadastro-instalacao.md) | proposto | formato: texto<br>pessoas: lista<br>papeis: lista<br>equipes: lista<br>pessoasInativas: lista<br>equipamentosInativos: lista<br>eventos: lista<br>ultimaEncarnacao: inteiro<br>ultimoEvento: texto ou nulo<br>acl: objeto<br>conexoesMesa: lista<br>patchesMesa: lista<br>vinculosEntradaComputador: lista<br>revisaoEntradasComputador: inteiro |
| [modelo.canal](mesa/canal.md) | proposto | id: identificador<br>codigo: texto<br>nome: texto<br>cor: representacao de cor<br>entradaDigital: referencia<br>ganho: controle de ganho<br>equalizador: modelo.equalizador_parametrico<br>filtroPassaAltas: modelo.filtro_passa_altas<br>filtroPassaBaixas: modelo.filtro_passa_baixas<br>deEsser: modelo.de_esser<br>gate: modelo.gate<br>compressor: modelo.compressor<br>efeitos: visao de envios a processadores de efeito<br>sintetizador: processamento ou referencia<br>mute: controle de ativacao<br>pan: controle de posicionamento<br>envios: visao de referencias a modelo.envio<br>vinculosEstereo: visao de referencias a modelo.vinculo_estereo |
| [modelo.canal_captura](voz/canal-captura.md) | proposto | entrada: referencia a modelo.entrada_audio_sistema<br>identificador: identificador<br>nome: texto<br>canalMesa: referencia a modelo.canal |
| [modelo.capacidade_mesa](../integracoes/capacidade-mesa.md) | proposto | mesa: referencia a modelo.equipamento_mesa<br>recurso: identificador de recurso tipado<br>operacao: identificador de operacao tipada<br>contextoAvaliacao: estrutura proposta de identificacao atual<br>contextoAvaliacao.modelo: identificador tipado<br>contextoAvaliacao.firmware: versao identificada<br>contextoAvaliacao.adapter: identificador de implementacao<br>contextoAvaliacao.versaoAdapter: versao identificada<br>contextoAvaliacao.configuracaoRelevante: referencias tipadas ou estado observado<br>contextoAvaliacao.geracao: identificador opaco local<br>suporteMesa: texto<br>suporteAdapter: texto<br>restricoes: estrutura proposta de restricoes por variante<br>restricoes.condicoes: lista de condicoes tipadas<br>restricoes.parametros: lista de restricoes por parametro<br>restricoes.parametros.parametro: identificador tipado<br>restricoes.parametros.unidade: identificador tipado<br>restricoes.parametros.minimo: numero finito<br>restricoes.parametros.maximo: numero finito<br>restricoes.parametros.resolucao: numero finito positivo<br>restricoes.parametros.valoresEspeciais: lista de identificadores tipados<br>evidencia: lista proposta de evidencias ou referencias<br>evidencia.origem: referencia a fonte verificavel<br>evidencia.metodo: identificador tipado<br>evidencia.afirmacao: descricao tipada da alegacao<br>evidencia.escopo: estrutura tipada<br>evidencia.versoes: estrutura tipada<br>evidencia.data: data ou instante |
| [modelo.colecao_configuracoes_mesa](mesa/colecao-configuracoes.md) | proposto | mesa: referencia a modelo.equipamento_mesa<br>identificacaoNativa: identificador<br>nome: texto<br>configuracoes: colecao de referencias a modelo.configuracao_salva_mesa |
| [modelo.compressor](mesa/processamentos/compressor.md) | proposto | ativo: booleano<br>thresholdDb: numero<br>ratio: numero ou infinito<br>attackMs: numero<br>releaseMs: numero<br>makeupGainDb: numero<br>knee: valor de knee<br>holdMs: numero |
| [modelo.conexao_mesa](instalacao/conexao-mesa.md) | proposto | mesa: identificador<br>endereco: texto<br>adapter: texto<br>revisao: inteiro |
| [modelo.conexao_portas](instalacao/conexao-portas.md) | implementado_json | extremidadeA: objeto de referencia a porta embutida<br>extremidadeA.equipamento: referencia a modelo.equipamento<br>extremidadeA.porta: identificador local<br>extremidadeB: objeto de referencia a porta embutida<br>extremidadeB.equipamento: referencia a modelo.equipamento<br>extremidadeB.porta: identificador local<br>sentidoSinal: A_para_B, B_para_A, bidirecional ou desconhecido |
| [modelo.configuracao_salva_mesa](mesa/configuracao-salva.md) | proposto | mesa: referencia a modelo.equipamento_mesa<br>identificacaoNativa: identificador<br>nome: texto<br>tipoNativo: texto<br>escopo: descricao estruturada a definir<br>colecaoNativa: referencia a definir |
| [modelo.confirmacao_operacao](../aplicacao/executor-operacoes.md) | substituido | confirmacaoId: texto<br>solicitacaoId: texto<br>ator: referencia confiavel<br>operacao: texto<br>alvo: referencia tipada ou nulo<br>parametros: objeto<br>revisoes: lista de objeto<br>estado: enum<br>expiraEm: data-hora ou nulo |
| [modelo.conjunto_equipamentos](equipamentos/conjunto-equipamentos.md) | proposto | id: texto<br>nome: texto<br>itens: colecao de objetos<br>revisao: inteiro |
| [modelo.consentimento_gravacao](../aplicacao/avaliacao-comandos-voz.md) | proposto | pessoa_id: referencia<br>modos: lista<br>registrado_em: texto<br>registrado_por: texto<br>revogado_em: texto |
| [modelo.de_esser](mesa/processamentos/de-esser.md) | proposto | ativo: booleano<br>frequenciaHz: numero<br>thresholdDb: numero<br>ratio: numero ou infinito |
| [modelo.entrada_audio_sistema](voz/entrada-audio.md) | proposto | identificador: identificador<br>nome: texto<br>tipo: texto<br>canais: colecao de referencias a modelo.canal_captura<br>equipamento: referencia a modelo.equipamento<br>provider: referencia a contrato de captura |
| [modelo.entrada_digital](mesa/entrada-digital.md) | proposto | id: identificador<br>codigo: texto<br>nome: texto |
| [modelo.entrada_usb_mesa](voz/entrada-usb-mesa.md) | proposto | mesa: referencia a modelo.equipamento<br>dispositivo: texto<br>api: texto |
| [modelo.envio](mesa/envio.md) | proposto | canal: referencia<br>saida: referencia<br>fader: controle de nivel<br>pan: controle de posicionamento opcional<br>mute: controle<br>prePosFader: controle<br>pontoCaptacao: controle ou referencia |
| [modelo.equalizador_grafico](mesa/processamentos/equalizador-grafico.md) | proposto | ativo: booleano<br>bandas: lista de objetos embutidos<br>bandas.frequenciaHz: numero<br>bandas.ganhoDb: numero |
| [modelo.equalizador_parametrico](mesa/processamentos/equalizador.md) | proposto | ativo: booleano<br>bandas: lista ordenada de modelo.banda_equalizacao<br>modo: texto |
| [modelo.equipamento](equipamentos/equipamento.md) | proposto | nome: texto<br>tipo: texto ou tipo a definir<br>cor: texto<br>conexao: texto<br>modelo: texto<br>fabricante: texto<br>portas: lista de objetos embutidos<br>portas.codigo: texto<br>portas.nome: texto<br>portas.funcaoAudio: texto |
| [modelo.equipamento_conector](equipamentos/equipamento-conector.md) | proposto | tipo: texto ou tipo a definir<br>nome: texto<br>portas: lista de porta embutida<br>conexoes: colecao de relacoes entre portas |
| [modelo.equipamento_entrada](equipamentos/equipamento-entrada.md) | proposto | tipo: texto ou tipo a definir<br>nome: texto<br>portas: lista de porta embutida |
| [modelo.equipamento_mesa](mesa/equipamento-mesa.md) | proposto | nome: texto<br>tipo: texto ou tipo a definir<br>ip: endereco IP<br>marca: texto<br>adapter: referencia ou identificacao<br>comandosAdapter: associacao<br>portas: lista de porta embutida<br>entradasDigitais: colecao de referencias<br>saidasDigitais: colecao de referencias<br>mapeamentosEntrada: colecao de relacoes<br>mapeamentosSaida: colecao de relacoes<br>canais: colecao de referencias<br>envios: colecao de referencias<br>vinculosEstereo: colecao de referencias<br>roteamentos: colecao de referencias<br>gruposMute: colecao de referencias a modelo.grupo_mute<br>gruposVisualizacao: colecao de referencias a modelo.grupo_visualizacao<br>gruposVca: colecao de referencias a modelo.grupo_vca<br>subgrupos: colecao de referencias a modelo.subgrupo_audio<br>gruposAutomix: colecao de referencias a modelo.grupo_automix<br>capacidades: colecao de referencias a modelo.capacidade_mesa |
| [modelo.equipamento_saida](equipamentos/equipamento-saida.md) | proposto | tipo: texto ou tipo a definir<br>nome: texto<br>portas: lista de porta embutida |
| [modelo.equipe](pessoas/equipe.md) | proposto | id: texto<br>codigo: texto<br>nome: texto<br>integrantes: colecao de objetos embutidos<br>integrantes.pessoa: ID opaco de modelo.pessoa<br>integrantes.papeis: colecao de IDs opacos de modelo.papel |
| [modelo.escolha_retorno_local](../aplicacao/escolha-retorno-local.md) | proposto | musico: referência<br>equipamento: referência<br>medusa: referência<br>via: inteiro |
| [modelo.escolhas_registro_voz](../aplicacao/avaliacao-comandos-voz.md) | proposto | resultado: booleano<br>frase: booleano<br>contexto: booleano<br>acompanhar: booleano<br>revisao: inteiro |
| [modelo.etapa_evento](eventos/etapa.md) | proposto | id: texto<br>evento: referencia a modelo.evento<br>nome: texto<br>perfis: colecao de pares de referencias a modelo.papel<br>participantes: colecao de referencias a modelo.participante_evento<br>configuracoesMesa: colecao de referencias a modelo.configuracao_salva_mesa |
| [modelo.evento](eventos/evento.md) | proposto | codigo: texto<br>nome: texto<br>equipe: referencia a modelo.equipe<br>participantes: colecao de referencias a modelo.participante_evento<br>status: referencia a estado configuravel<br>usosEquipamento: colecao de referencias a modelo.uso_equipamento_evento<br>equipamentosPorParticipante: visao de referencias a modelo.uso_equipamento_evento<br>etapas: colecao de referencias a modelo.etapa_evento |
| [modelo.evidencia_comissionamento_envio](../aplicacao/piloto-voz-retorno.md) | proposto | estado: enum<br>motivo: texto<br>alvo: objeto<br>adapter: texto<br>firmware_declarado: texto<br>identidade_observada: objeto<br>inicial: objeto<br>ajuste: objeto<br>restauracao: objeto<br>recuperacao: enum<br>encerramento: objeto |
| [modelo.executor_operacoes_autorizadas](../aplicacao/executor-operacoes.md) | proposto | catalogo: dependencia de catalogo de operacoes tipadas<br>avaliadorAcesso: dependencia de avaliacao de acesso<br>despachante: dependencia de despacho explicito<br>confirmacao: dependencia de verificacao de confirmacao |
| [modelo.exposicao_operacao_cli](../interfaces/cli/especificacao.md) | proposto | operacao_id: texto<br>caminho: lista de texto |
| [modelo.filtro_passa_altas](mesa/processamentos/passa-altas.md) | proposto | ativo: booleano<br>frequenciaCorteHz: numero<br>inclinacao: valor de inclinacao |
| [modelo.filtro_passa_baixas](mesa/processamentos/passa-baixas.md) | proposto | ativo: booleano<br>frequenciaCorteHz: numero<br>inclinacao: valor de inclinacao |
| [modelo.gate](mesa/processamentos/gate.md) | proposto | ativo: booleano<br>thresholdDb: numero ou menos infinito<br>attackMs: numero<br>holdMs: numero<br>releaseMs: numero<br>depthDb: numero ou menos infinito |
| [modelo.grupo_automix](mesa/grupos/grupo-automix.md) | proposto | codigo: identificador<br>nome: texto<br>ativo: booleano<br>membros: colecao de objetos embutidos<br>membros.canal: referencia a modelo.canal<br>membros.peso: numero<br>tempoResposta: controle ou referencia |
| [modelo.grupo_mute](mesa/grupos/grupo-mute.md) | proposto | codigo: identificador<br>nome: texto<br>membros: colecao de referencias a canais ou controles silenciaveis<br>ativo: booleano |
| [modelo.grupo_vca](mesa/grupos/grupo-vca.md) | proposto | codigo: identificador<br>nome: texto<br>membros: colecao de referencias a canais<br>nivel: controle de nivel<br>mute: controle de mute |
| [modelo.grupo_visualizacao](mesa/grupos/grupo-view.md) | proposto | codigo: identificador<br>nome: texto<br>membros: colecao de referencias a elementos de visualizacao |
| [modelo.harness_capacidades_adapter](../harness-interpretacao.md) | proposto | provedor: texto<br>versao: texto<br>multiplas_acoes: enum<br>saida_estruturada: enum<br>limite_entrada: inteiro ou nulo<br>unidade_limite: enum ou nulo<br>cancelamento: enum<br>observacoes: texto |
| [modelo.harness_catalogo](../harness-interpretacao.md) | proposto | versao: texto<br>completude: enum<br>operacoes: lista de objeto<br>operacoes.id: texto<br>operacoes.descricao: texto<br>operacoes.parametros: lista de objeto<br>operacoes.parametros.nome: texto<br>operacoes.parametros.tipo: enum<br>operacoes.parametros.obrigatorio: booleano<br>operacoes.parametros.restricoes: objeto<br>operacoes.efeito: enum<br>operacoes.capacidade: texto ou nulo<br>operacoes.confirmacao: enum<br>operacoes.revisao_exigida: booleano<br>operacoes.cria: texto |
| [modelo.harness_contexto](../harness-interpretacao.md) | proposto | versao: texto<br>retrato_id: texto<br>gerado_em: data-hora<br>completude: enum<br>escopo: texto<br>entidades: lista de objeto<br>entidades.ref: referencia<br>entidades.ref.tipo: texto<br>entidades.ref.id: texto<br>entidades.ref.escopo: texto ou nulo<br>entidades.fonte: proveniencia<br>entidades.fonte.origem: enum<br>entidades.fonte.revisao: texto ou nulo<br>entidades.fonte.observado_em: data-hora ou nulo<br>entidades.atributos: objeto<br>entidades.relacoes: lista de referencia<br>entidades.relacoes.campo: texto<br>entidades.relacoes.alvo: referencia<br>entidades.relacoes.alvo.tipo: texto<br>entidades.relacoes.alvo.id: texto<br>entidades.relacoes.alvo.escopo: texto ou nulo<br>observacoes: lista de objeto<br>observacoes.alvo: referencia<br>observacoes.alvo.tipo: texto<br>observacoes.alvo.id: texto<br>observacoes.alvo.escopo: texto ou nulo<br>observacoes.propriedade: texto<br>observacoes.valor: valor JSON ou nulo<br>observacoes.estado: enum<br>observacoes.unidade: texto ou nulo<br>observacoes.fonte: proveniencia<br>observacoes.fonte.origem: enum<br>observacoes.fonte.revisao: texto ou nulo<br>observacoes.fonte.observado_em: data-hora ou nulo |
| [modelo.harness_pedido](../harness-interpretacao.md) | proposto | versao: texto<br>pedido_id: texto<br>texto: texto<br>origem: enum<br>origem_voz: referencia ou nulo<br>origem_voz.tipo: texto<br>origem_voz.id: texto<br>origem_voz.escopo: texto ou nulo<br>provedor: texto<br>consentimento_id: texto<br>retrato_id: texto<br>catalogo_versao: texto |
| [modelo.harness_projecao_loop](../harness-interpretacao.md) | proposto | pedido: texto<br>destinos: lista de objeto<br>destinos.id: texto<br>destinos.rotulo: texto<br>destinos.proprio: booleano<br>canais: lista de objeto<br>canais.id: texto<br>canais.rotulo: texto<br>permitidos: lista de objeto<br>permitidos.destino: texto<br>permitidos.canais: lista de texto<br>permitidos.operacoes: lista de texto<br>plano: lista de objeto<br>plano.posicao: inteiro<br>plano.operacao_id: texto<br>plano.parametros: objeto |
| [modelo.harness_resultado](../harness-interpretacao.md) | proposto | versao: texto<br>pedido_id: texto<br>retrato_id: texto<br>catalogo_versao: texto<br>tipo: enum<br>acoes: lista de objeto<br>acoes.posicao: inteiro<br>acoes.operacao_id: texto<br>acoes.parametros: objeto<br>acoes.trecho: texto<br>esclarecimento: objeto ou nulo<br>esclarecimento.pergunta: texto<br>esclarecimento.opcoes: lista de referencia<br>esclarecimento.opcoes.tipo: texto<br>esclarecimento.opcoes.id: texto<br>esclarecimento.opcoes.escopo: texto ou nulo<br>erro: objeto ou nulo<br>erro.codigo: enum<br>erro.mensagem: texto |
| [modelo.interface_captura_audio](../integracoes/capturador-audio.md) | proposto | capacidades: objeto<br>entrada: referencia a modelo.entrada_audio_sistema<br>canais: lista de referencias a modelo.canal_captura<br>formato: objeto<br>estado: enum |
| [modelo.interface_operacao_terminal](../interfaces/indice.md) | proposto | tecnologia: texto<br>telaAtual: identificador de tela<br>contextoOperador: contexto confiavel ou desconhecido<br>estadoApresentacao: objeto<br>fronteiraOperacoes: dependencia de executor de operacoes autorizadas |
| [modelo.observacoes_governanca](../infra/governanca-agentes.md) | implementado | formato: texto<br>referencia: objeto<br>candidata: objeto |
| [modelo.ocorrencia_evento](eventos/calendario.md) | proposto | id: texto<br>evento: referencia a modelo.evento<br>inicio: data e hora local<br>fim: data e hora local<br>vigenteDesde: instante UTC<br>encerradaEm: instante UTC ou ausente<br>revisao: inteiro |
| [modelo.origem_captura_voz](voz/origem-voz.md) | proposto | evento: referencia a modelo.evento<br>comandosHabilitados: booleano |
| [modelo.origem_voz_microfone_mesa](voz/origem-microfone-mesa.md) | proposto | usoEquipamento: referencia a modelo.uso_equipamento_evento<br>canalCaptura: referencia a modelo.canal_captura |
| [modelo.papel](pessoas/papel.md) | proposto | id: texto<br>codigo: texto<br>nome: texto<br>acessos: visao de referencias a modelo.regra_acesso |
| [modelo.participante_evento](eventos/participante-evento.md) | proposto | id: texto<br>evento: referencia a modelo.evento<br>pessoa: referencia a modelo.pessoa<br>papeis: colecao de IDs opacos de modelo.papel |
| [modelo.patch_mesa_cadastrado](mesa/roteamento-mesa.md) | proposto | mesa: identificador<br>revisao: inteiro<br>rotas: lista de objetos |
| [modelo.pedido_mute_contribuicoes](../aplicacao/mesa/mute-contribuicoes.md) | proposto | mesa: identificador<br>canal: identificador<br>saidas: lista de identificadores<br>mute: booleano |
| [modelo.permissao](acesso/permissao.md) | proposto | codigo: texto<br>nome: texto<br>operacao: referencia a operacao tipada<br>categoria: texto<br>acao: texto<br>campo: objeto embutido<br>campo.entidade: identificador de entidade<br>campo.nome: identificador de campo |
| [modelo.pessoa](pessoas/pessoa.md) | proposto | id: texto<br>nome: texto<br>papeis: colecao de IDs opacos de modelo.papel<br>equipamentos: colecao de IDs opacos de modelo.equipamento |
| [modelo.porta_controle_mesa](../integracoes/porta-mesa.md) | proposto | mesa: referencia a modelo.equipamento_mesa<br>geracao: identificador opaco local<br>configuracaoConexao: referencia opaca a configuracao do adapter<br>estadoConexao: estrutura proposta de estado local<br>estadoConexao.mesa: referencia a modelo.equipamento_mesa<br>estadoConexao.situacao: texto<br>estadoConexao.geracao: identificador opaco local<br>estadoConexao.motivo: categoria sanitizada<br>sincronizacao: estrutura proposta por escopo<br>sincronizacao.selecao: conjunto autorizado de alvos e campos<br>sincronizacao.situacao: texto<br>sincronizacao.geracao: identificador opaco local<br>cursorObservacao: identificador opaco local<br>alvo: referencia tipada de recurso<br>alvoInicial: uniao proposta de canal ou contribuicao de saida<br>alvoInicial.tipo: texto<br>alvoInicial.canal: referencia a modelo.canal<br>alvoInicial.saida: referencia a modelo.saida_digital<br>alvoInicial.caminho: identificador tipado de via<br>observacao: uniao de desconhecido, observado ou desatualizado<br>observacao.alvo: referencia tipada de recurso<br>observacao.campo: identificador tipado<br>observacao.situacao: texto<br>observacao.valor: valor tipado da variante<br>observacao.unidade: identificador tipado<br>observacao.origem: identificador de origem verificada<br>observacao.recebidoEm: instante local<br>observacao.geracao: identificador opaco local<br>observacao.revisao: identificador local<br>retratoObservacao: estrutura imutavel de observacao<br>retratoObservacao.mesa: referencia a modelo.equipamento_mesa<br>retratoObservacao.selecao: conjunto de alvos e campos tipados<br>retratoObservacao.criterioAtualidade: criterio tipado<br>retratoObservacao.geracao: identificador opaco local<br>retratoObservacao.observacoes: lista de observacoes por alvo e campo<br>retratoObservacao.completude: texto<br>retratoObservacao.cursorObservacao: identificador opaco local<br>eventoObservacao: uniao discriminada de alteracao, lacuna ou encerramento<br>eventoObservacao.tipo: texto<br>eventoObservacao.mesa: referencia a modelo.equipamento_mesa<br>eventoObservacao.geracao: identificador opaco local<br>eventoObservacao.cursorObservacao: identificador opaco local<br>eventoObservacao.alvo: referencia tipada de recurso<br>eventoObservacao.observacao: observacao de campo<br>eventoObservacao.escopoAfetado: selecao autorizada de alvos e campos<br>eventoObservacao.motivo: categoria sanitizada<br>capacidade: avaliacao proposta em modelo.capacidade_mesa<br>nivelAbsoluto: uniao discriminada de posicao, decibeis ou silencio<br>nivelAbsoluto.tipo: texto<br>nivelAbsoluto.valor: numero finito<br>estadoMute: booleano<br>solicitacao: uniao fechada de variantes tipadas<br>solicitacao.solicitacaoId: identificador opaco local<br>solicitacao.mesa: referencia a modelo.equipamento_mesa<br>solicitacao.alvo: referencia tipada de recurso ou par canal e destino<br>solicitacao.variante: identificador de operacao tipada<br>solicitacao.parametros: estrutura especifica da variante<br>solicitacao.parametros.nivel: nivelAbsoluto<br>solicitacao.parametros.mute: booleano<br>solicitacao.revisaoEsperada: identificador local<br>resultado: estrutura tipada de resultado de solicitacao<br>resultado.solicitacaoId: identificador opaco local<br>resultado.mesa: referencia a modelo.equipamento_mesa<br>resultado.alvo: referencia tipada de recurso ou par canal e destino<br>resultado.tentativaId: identificador opaco local<br>resultado.situacao: texto<br>resultado.motivo: erro tipado sanitizado<br>resultado.motivo.categoria: texto<br>resultado.motivo.fase: texto<br>resultado.motivo.campo: identificador tipado<br>resultado.motivo.detalheSeguro: texto sanitizado<br>resultado.resultadosPorAlvo: lista de resultados individuais tipados<br>cancelamento: sinal local e prazo opcional |
| [modelo.preset](mesa/preset.md) | proposto | id: identificador interno<br>nome: texto<br>escopo: tipo de escopo<br>descricao: texto<br>conteudo: configuracao tipada versionada<br>compatibilidade: regras estruturadas |
| [modelo.processador_efeito](mesa/processamentos/processador-efeito.md) | proposto | id: identificador<br>tipo: texto<br>parametros: estrutura tipada por algoritmo<br>retorno: referencia |
| [modelo.projecao_observacoes_mesa](../integracoes/porta-mesa.md) | proposto | geracao: identificador opaco local<br>alvo: referencia tipada mesa e canal<br>campo: texto<br>valor: booleano para mute ou numero finito para fader<br>recebidoEm: numero finito<br>situacao: texto |
| [modelo.referencia_preset_externo](mesa/referencia-preset-externo.md) | proposto | id: identificador interno<br>preset: referencia a modelo.preset<br>mesa: referencia a modelo.equipamento_mesa<br>localizacao: tipo de localizacao<br>banco: texto<br>tipoExterno: texto<br>nomeExterno: texto<br>identificadorExterno: texto opaco<br>estadoObservacao: estado de observacao<br>observadoEm: instante |
| [modelo.registro_cadastro_voz](analise/registro-operacional.md) | proposto | pedido_id: identificador<br>iniciado_em: texto<br>resultado: texto<br>motivo: texto<br>evento_id: referencia<br>pessoa_id: referencia<br>papeis: lista<br>canal_origem: inteiro<br>acoes: lista<br>ciclos: lista |
| [modelo.registro_comando_voz](../aplicacao/avaliacao-comandos-voz.md) | proposto | pedido_id: identificador<br>iniciado_em: texto<br>evento_id: referencia<br>pessoa_id: referencia<br>canal_origem: inteiro<br>tipo_pedido: texto<br>etapa_final: texto<br>resultado: texto<br>motivo: texto<br>acoes: lista<br>tempos_ms: objeto<br>chamadas: lista<br>sinal: objeto<br>contexto: objeto<br>conferencia: objeto<br>gravacao_id: identificador |
| [modelo.registro_operacional](analise/registro-operacional.md) | proposto | pedido_id: identificador<br>iniciado_em: texto<br>origem: texto<br>evento_id: referencia<br>pessoa_id: referencia<br>papeis: lista<br>pedido_original_id: identificador<br>intencao: texto<br>alvo: objeto<br>anterior: numero<br>posterior: numero<br>unidade: texto<br>resultado: texto<br>motivo: texto<br>ciclos: lista |
| [modelo.registro_troca_evento](analise/registro-operacional.md) | proposto | pedido_id: identificador<br>iniciado_em: texto<br>resultado: texto<br>causa: texto<br>origem_anterior: texto<br>evento_anterior: referencia<br>origem_nova: texto<br>evento_novo: referencia<br>efetivo_em: texto<br>percebido_em: texto |
| [modelo.regra_acesso](acesso/regra-acesso.md) | proposto | papel: referencia a modelo.papel<br>permissao: referencia a modelo.permissao<br>contexto: referencia a modelo.evento ou todos-os-eventos<br>escopo: alcance ou alvo fixo |
| [modelo.relatorio_aderencia](../infra/aderencia.md) | proposto | formato: texto<br>base: texto ou nulo<br>arquivos_alterados: lista de textos<br>ci: objeto<br>ci.evento: enum<br>ci.testada: texto<br>ci.ponta_pr: texto<br>ci.padrao: texto<br>estado: enum<br>erro_operacional: booleano<br>medicao: objeto<br>criterios: lista de objetos<br>criterios.entrega: texto<br>criterios.id: texto<br>criterios.secao: texto<br>criterios.codigo: lista de textos<br>criterios.testes: lista de objetos<br>criterios.estado: enum<br>criterios.revisao_jev: enum<br>criterios.evidencia_jev: objeto<br>sem_rastro: lista de objetos<br>inventario: objeto<br>inventario.arquivos: lista de objetos<br>inventario.lacunas: lista de objetos<br>inventario.mudancas: objeto<br>tolerancias_fronteiras: objeto |
| [modelo.resultado_operacao](../aplicacao/executor-operacoes.md) | proposto | versao: texto<br>solicitacaoId: texto<br>estado: enum<br>dados: objeto ou lista ou nulo<br>motivo: texto ou nulo<br>confirmacaoId: texto ou nulo<br>itens: lista de objeto<br>itens.alvo: referencia tipada<br>itens.estado: enum<br>itens.motivo: texto ou nulo |
| [modelo.roteamento_mesa](mesa/roteamento-mesa.md) | proposto | origem: referencia a ponto de sinal<br>destino: referencia a ponto de sinal<br>pontoCaptacao: referencia ou valor<br>via: identificacao de via |
| [modelo.saida_digital](mesa/saida-digital.md) | proposto | id: identificador<br>codigo: texto<br>nome: texto<br>tipo: tipo de saida<br>faderGeral: controle de nivel<br>equilibrioGeral: controle opcional de equilibrio<br>equalizadorGrafico: referencia ou objeto modelo.equalizador_grafico |
| [modelo.selecao_manual_evento](eventos/calendario.md) | proposto | evento: referencia a modelo.evento<br>selecionadoEm: instante UTC<br>ultimoPedidoEm: instante UTC<br>ocorrencia: referencia a modelo.ocorrencia_evento ou ausente |
| [modelo.solicitacao_operacao](../aplicacao/executor-operacoes.md) | proposto | versao: texto<br>solicitacaoId: texto<br>operacao: texto<br>alvo: referencia tipada ou nulo<br>parametros: objeto<br>revisoes: lista de objeto<br>revisoes.recurso: referencia tipada<br>revisoes.origem: enum<br>revisoes.token: texto<br>confirmacaoId: texto ou nulo |
| [modelo.subgrupo_audio](mesa/grupos/subgrupo.md) | proposto | codigo: identificador<br>nome: texto<br>membros: colecao de referencias a fontes de audio<br>saida: referencia a saida ou barramento<br>nivel: controle de nivel<br>processamentos: colecao de referencias a processamentos |
| [modelo.sugestao_equalizacao](analise/sugestao-equalizacao.md) | proposto | diferenca: lista<br>hpf: objeto<br>bandas: lista |
| [modelo.uso_equipamento_evento](eventos/uso-equipamento-evento.md) | proposto | id: texto<br>evento: referencia a modelo.evento<br>participante: ID opaco opcional de modelo.participante_evento<br>equipamento: referencia a modelo.equipamento |
| [modelo.via_interna](instalacao/via-interna.md) | proposto | equipamento: referencia a modelo.equipamento_conector<br>portas: colecao de identificadores locais<br>sentidoSinal: valor de sentido a definir |
| [modelo.vinculo_entrada](instalacao/vinculo-entrada.md) | proposto | equipamento: referencia a modelo.equipamento<br>porta: identificador local<br>entradaFisica: inteiro<br>canaisMesaInformados: lista de inteiro |
| [modelo.vinculo_entrada_computador](voz/vinculo-entrada-computador.md) | proposto | pessoa: referencia a modelo.pessoa<br>dispositivo: texto<br>api: texto<br>via: inteiro<br>canalMesa: inteiro |
| [modelo.vinculo_estereo](mesa/vinculo-estereo.md) | proposto | id: identificador<br>tipo: tipo de vinculo<br>membros: referencias<br>lados: associacao opcional de referencia de membro a lado<br>parametrosVinculados: conjunto de referencias a parametros<br>ativo: booleano ou nulo |
| [modelo.vinculo_pessoa_preset](pessoas/vinculo-pessoa-preset.md) | proposto | pessoa: referencia a modelo.pessoa<br>preset: referencia a modelo.preset<br>observacao: texto |
| [modelo.vinculo_retorno](instalacao/vinculo-retorno.md) | proposto | equipamento: referencia a modelo.equipamento<br>auxiliares: colecao de inteiros |
| [piloto.configuracao](../aplicacao/piloto-voz-retorno.md) | proposto | mesa: objeto<br>mesa.endereco: texto<br>mesa.biblioteca: texto<br>pessoas: lista<br>pessoas.id: identificador<br>pessoas.nome: texto<br>pessoas.canal_microfone: inteiro<br>pessoas.canal_usb: inteiro<br>pessoas.aux_retorno: inteiro<br>pessoas.pedal: objeto<br>pessoas.pedal.tipo: texto<br>pessoas.pedal.identificador: texto<br>fontes: lista<br>fontes.canal: inteiro<br>fontes.nomes: lista de texto<br>travas: objeto<br>travas.passo: inteiro<br>travas.passo_maximo: inteiro<br>travas.teto: inteiro<br>travas.comandos_por_minuto: inteiro<br>travas.duracao_maxima_fala_ms: inteiro<br>transcricao: objeto<br>transcricao.modelo: texto<br>registro: objeto<br>registro.guardar_texto: booleano |
| [piloto.escolha_comando_resultado](../aplicacao/piloto-voz-retorno.md) | proposto | estado: texto<br>motivo: texto<br>comando: objeto<br>comando.intencao: texto<br>comando.pessoa: identificador<br>comando.fonte: inteiro |
| [piloto.sessao_retorno_texto](../aplicacao/retorno-texto-acl.md) | proposto | formato: texto<br>config_piloto: texto<br>pessoa: texto<br>contexto: texto<br>papeis: lista de texto<br>regras: lista<br>rotulos_compartilhaveis: objeto |

## Referências não resolvidas

Referências declaradas sem contrato ou tabela correspondente no inventário; não são criadas entidades fictícias.

Nenhuma.
