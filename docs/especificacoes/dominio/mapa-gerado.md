---
nome: "Mapa gerado dos contratos"
resumo: "Diagrama gerado dos contratos de domínio, componentes e persistência com referências declaradas."
status: "em_construcao"
ultima_alteracao: "2026-11-25"
links_referencia: ["formato.md", "../../sistema-atual/mapa-dados-sqlite.md"]
---
## Situação atual

- Estado: Gerado automaticamente a partir dos contratos documentais; inclui propostas e persistência descritas em estados separados.
- Integração: Execute `npm run docs:map` após alterar contratos; `npm run docs:map:check` detecta divergência no arquivo gerado.
- Validação: Geração estrutural; não verifica código, banco, cardinalidade, autorização ou equipamento.

# Mapa gerado dos contratos

Não edite este arquivo manualmente. As setas indicam apenas referências declaradas, não necessariamente campos, propriedade, cardinalidade ou fluxos. Os campos, inclusive embutidos, são listados abaixo com os tipos registrados. Consulte o contrato de origem para restrições e pendências.

```mermaid
flowchart LR
  subgraph n6bc4bdbf7fc88968["persistido"]
    n43fbd78d74588de3["cadastro.assignments"]
    n771bc753a9670bd0["cadastro.equipment"]
    na8ec5e93902d251f["cadastro.input_sources"]
    nfaff926dfffa1589["cadastro.monitor_assignments"]
    nd3b42466735ff140["cadastro.monitor_config"]
    na8e0082df269102e["cadastro.monitor_returns"]
    n523060e72b940776["cadastro.people"]
    n45dd57aa5d88de3d["cadastro.physical_devices"]
    n2cbc8d506ec50b48["cadastro.roles"]
    nd611780e5e51f35f["cadastro.session_members"]
    n37c5c749281b0459["cadastro.session_roles"]
    nc91fe1e56f2432df["cadastro.session_teams"]
    na79ac3e2fa65a230["cadastro.sessions"]
    n1064d12366fa9266["cadastro.signal_links"]
    na81e3899ff6d18e2["cadastro.signal_points"]
    n4470cf05a800f9ef["cadastro.team_member_roles"]
    n85d6db72b4941d23["cadastro.team_members"]
    n62390fc0f313e95c["cadastro.teams"]
    nb63dcb9e4b106080["cadastro.voice_proposals"]
  end
  subgraph na5bd9745501a22f5["proposto"]
    na5e8d3947f3dc341["modelo.banda_equalizacao"]
    n8f434f15e56a4898["modelo.canal"]
    n6a9166d572a9d52a["modelo.canal_captura"]
    ndeb22a3592593abf["modelo.capacidade_mesa"]
    nb1dc550a011e24d2["modelo.colecao_configuracoes_mesa"]
    n307de46997c145e4["modelo.compressor"]
    n587bfde8e4903ac3["modelo.conexao_portas"]
    n61d1ca640319ebf9["modelo.configuracao_salva_mesa"]
    n91b14b2df30c017b["modelo.de_esser"]
    n6e4e45723985a85f["modelo.entrada_audio_sistema"]
    nad1e925c2cbcf597["modelo.entrada_digital"]
    n23694e1709c76154["modelo.envio"]
    nd6c5fb66ec8d646d["modelo.equalizador_grafico"]
    n3d4e840e917b3290["modelo.equalizador_parametrico"]
    n3f4a94c555a401e6["modelo.equipamento"]
    nff6d64a3065c2b09["modelo.equipamento_conector"]
    n2f2e850d333b9c85["modelo.equipamento_entrada"]
    n62e78c85b41f60a9["modelo.equipamento_mesa"]
    n4964be797c7bfab7["modelo.equipamento_saida"]
    nbbed9a3971f0bc12["modelo.equipe"]
    nda444c1b76c24326["modelo.etapa_evento"]
    n7e0f9265a8f523f9["modelo.evento"]
    n632ae0898f9f308a["modelo.executor_operacoes_autorizadas"]
    n4b750cb1872607e4["modelo.filtro_passa_altas"]
    n6f3f82f5ab247c73["modelo.filtro_passa_baixas"]
    ned1aeb2ed796ee2e["modelo.gate"]
    n6da79bbc072d726e["modelo.grupo_automix"]
    n6cf9b1460ba8035f["modelo.grupo_mute"]
    n82de8409dd5d7fda["modelo.grupo_vca"]
    n2216e9103b04fffa["modelo.grupo_visualizacao"]
    n9d0c703393521579["modelo.interface_captura_audio"]
    n01e8aafa6d62d7db["modelo.origem_captura_voz"]
    nef5d1b11a0f568aa["modelo.papel"]
    n1e6b8677603f03e3["modelo.participante_evento"]
    nd2816cd5b78e16bf["modelo.permissao"]
    ne77a00e4d83f5238["modelo.pessoa"]
    nd199f4c0fbd1ca1f["modelo.processador_efeito"]
    nee6f3401e0db7ad7["modelo.regra_acesso"]
    nb945d687798385ad["modelo.roteamento_mesa"]
    n152e31c909ef8efc["modelo.saida_digital"]
    ne69c7309db6bae78["modelo.subgrupo_audio"]
    n11e0677d59a7bd0d["modelo.uso_equipamento_evento"]
    n28de7c2e53e442c3["modelo.via_interna"]
    n61220dc9413cf070["modelo.vinculo_estereo"]
  end
  n43fbd78d74588de3 -. "tabela" .-> n771bc753a9670bd0
  n43fbd78d74588de3 -. "tabela" .-> n523060e72b940776
  n43fbd78d74588de3 -. "tabela" .-> na79ac3e2fa65a230
  na8ec5e93902d251f -. "tabela" .-> n43fbd78d74588de3
  na8ec5e93902d251f -. "tabela" .-> na79ac3e2fa65a230
  nfaff926dfffa1589 -. "tabela" .-> na8e0082df269102e
  nfaff926dfffa1589 -. "tabela" .-> n523060e72b940776
  nfaff926dfffa1589 -. "tabela" .-> na79ac3e2fa65a230
  na8e0082df269102e -. "tabela" .-> na79ac3e2fa65a230
  nd611780e5e51f35f -. "tabela" .-> nc91fe1e56f2432df
  nd611780e5e51f35f -. "tabela" .-> n85d6db72b4941d23
  n37c5c749281b0459 -. "tabela" .-> n2cbc8d506ec50b48
  n37c5c749281b0459 -. "tabela" .-> nd611780e5e51f35f
  nc91fe1e56f2432df -. "tabela" .-> na79ac3e2fa65a230
  nc91fe1e56f2432df -. "tabela" .-> n62390fc0f313e95c
  n1064d12366fa9266 -. "tabela" .-> na79ac3e2fa65a230
  n1064d12366fa9266 -. "tabela" .-> na81e3899ff6d18e2
  na81e3899ff6d18e2 -. "tabela" .-> n771bc753a9670bd0
  na81e3899ff6d18e2 -. "tabela" .-> na8e0082df269102e
  na81e3899ff6d18e2 -. "tabela" .-> n523060e72b940776
  na81e3899ff6d18e2 -. "tabela" .-> n45dd57aa5d88de3d
  n4470cf05a800f9ef -. "tabela" .-> n2cbc8d506ec50b48
  n4470cf05a800f9ef -. "tabela" .-> n85d6db72b4941d23
  n85d6db72b4941d23 -. "tabela" .-> n523060e72b940776
  n85d6db72b4941d23 -. "tabela" .-> n62390fc0f313e95c
  nb63dcb9e4b106080 -. "tabela" .-> n43fbd78d74588de3
  nb63dcb9e4b106080 -. "tabela" .-> n771bc753a9670bd0
  nb63dcb9e4b106080 -. "tabela" .-> n523060e72b940776
  nb63dcb9e4b106080 -. "tabela" .-> na79ac3e2fa65a230
  na5e8d3947f3dc341 -. "entidade" .-> n3d4e840e917b3290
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
  n587bfde8e4903ac3 -. "entidade" .-> n3f4a94c555a401e6
  n61d1ca640319ebf9 -. "entidade" .-> n62e78c85b41f60a9
  n61d1ca640319ebf9 -. "entidade" .-> n7e0f9265a8f523f9
  n91b14b2df30c017b -. "entidade" .-> n8f434f15e56a4898
  n6e4e45723985a85f -. "entidade" .-> n6a9166d572a9d52a
  n6e4e45723985a85f -. "entidade" .-> n3f4a94c555a401e6
  nad1e925c2cbcf597 -. "entidade" .-> n8f434f15e56a4898
  nad1e925c2cbcf597 -. "entidade" .-> n62e78c85b41f60a9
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
  n9d0c703393521579 -. "entidade" .-> n6a9166d572a9d52a
  n9d0c703393521579 -. "entidade" .-> n6e4e45723985a85f
  n01e8aafa6d62d7db -. "entidade" .-> n6a9166d572a9d52a
  n01e8aafa6d62d7db -. "entidade" .-> n3f4a94c555a401e6
  n01e8aafa6d62d7db -. "entidade" .-> n62e78c85b41f60a9
  n01e8aafa6d62d7db -. "entidade" .-> n7e0f9265a8f523f9
  n01e8aafa6d62d7db -. "entidade" .-> n11e0677d59a7bd0d
  nef5d1b11a0f568aa -. "entidade" .-> nee6f3401e0db7ad7
  n1e6b8677603f03e3 -. "entidade" .-> n7e0f9265a8f523f9
  n1e6b8677603f03e3 -. "entidade" .-> nef5d1b11a0f568aa
  n1e6b8677603f03e3 -. "entidade" .-> ne77a00e4d83f5238
  ne77a00e4d83f5238 -. "entidade" .-> n3f4a94c555a401e6
  ne77a00e4d83f5238 -. "entidade" .-> nef5d1b11a0f568aa
  nd199f4c0fbd1ca1f -. "entidade" .-> n8f434f15e56a4898
  nd199f4c0fbd1ca1f -. "entidade" .-> n23694e1709c76154
  nee6f3401e0db7ad7 -. "entidade" .-> n7e0f9265a8f523f9
  nee6f3401e0db7ad7 -. "entidade" .-> nef5d1b11a0f568aa
  nee6f3401e0db7ad7 -. "entidade" .-> nd2816cd5b78e16bf
  nb945d687798385ad -. "entidade" .-> n8f434f15e56a4898
  nb945d687798385ad -. "entidade" .-> nad1e925c2cbcf597
  nb945d687798385ad -. "entidade" .-> n62e78c85b41f60a9
  nb945d687798385ad -. "entidade" .-> n152e31c909ef8efc
  n152e31c909ef8efc -. "entidade" .-> nd6c5fb66ec8d646d
  n152e31c909ef8efc -. "entidade" .-> n62e78c85b41f60a9
  ne69c7309db6bae78 -. "entidade" .-> n8f434f15e56a4898
  ne69c7309db6bae78 -. "entidade" .-> n62e78c85b41f60a9
  ne69c7309db6bae78 -. "entidade" .-> n152e31c909ef8efc
  n11e0677d59a7bd0d -. "entidade" .-> n3f4a94c555a401e6
  n11e0677d59a7bd0d -. "entidade" .-> n7e0f9265a8f523f9
  n11e0677d59a7bd0d -. "entidade" .-> n1e6b8677603f03e3
  n28de7c2e53e442c3 -. "entidade" .-> nff6d64a3065c2b09
  n61220dc9413cf070 -. "entidade" .-> n8f434f15e56a4898
  n61220dc9413cf070 -. "entidade" .-> n152e31c909ef8efc
```

## Campos por contrato

| Contrato | Estado | Campos e tipos declarados |
| --- | --- | --- |
| [cadastro.assignments](../../sistema-atual/dominio/sessoes/vinculo-fonte.md) | persistido | id: INTEGER<br>session_id: INTEGER<br>person_id: INTEGER<br>equipment_id: INTEGER<br>channel: INTEGER<br>status: TEXT |
| [cadastro.equipment](equipamentos/equipamento.md) | persistido | id: INTEGER<br>name: TEXT<br>kind: TEXT<br>color: TEXT<br>wireless: INTEGER<br>capsule: TEXT<br>model: TEXT |
| [cadastro.input_sources](../../sistema-atual/dominio/sessoes/entrada-fonte.md) | persistido | session_id: INTEGER<br>input_id: TEXT<br>assignment_id: INTEGER<br>binding_id: TEXT |
| [cadastro.monitor_assignments](../../sistema-atual/dominio/retornos/vinculo-retorno.md) | persistido | id: INTEGER<br>session_id: INTEGER<br>person_id: INTEGER<br>return_id: INTEGER<br>status: TEXT |
| [cadastro.monitor_config](../../sistema-atual/dominio/retornos/configuracao-aux.md) | persistido | id: INTEGER<br>aux_count: INTEGER<br>source: TEXT |
| [cadastro.monitor_returns](../../sistema-atual/dominio/retornos/retorno.md) | persistido | id: INTEGER<br>session_id: INTEGER<br>aux: INTEGER |
| [cadastro.people](../../sistema-atual/dominio/pessoas/pessoa.md) | persistido | id: INTEGER<br>name: TEXT |
| [cadastro.physical_devices](../../sistema-atual/dominio/instalacao/dispositivo-fisico.md) | persistido | id: INTEGER<br>name: TEXT<br>type: TEXT |
| [cadastro.roles](../../sistema-atual/dominio/pessoas/papel.md) | persistido | id: INTEGER<br>name: TEXT |
| [cadastro.session_members](../../sistema-atual/dominio/sessoes/participante-sessao.md) | persistido | session_id: INTEGER<br>team_id: INTEGER<br>person_id: INTEGER |
| [cadastro.session_roles](../../sistema-atual/dominio/sessoes/papel-sessao.md) | persistido | session_id: INTEGER<br>team_id: INTEGER<br>person_id: INTEGER<br>role_id: INTEGER |
| [cadastro.session_teams](../../sistema-atual/dominio/sessoes/equipe-sessao.md) | persistido | session_id: INTEGER<br>team_id: INTEGER |
| [cadastro.sessions](../../sistema-atual/dominio/sessoes/sessao.md) | persistido | id: INTEGER<br>name: TEXT |
| [cadastro.signal_links](../../sistema-atual/dominio/instalacao/ligacao-sinal.md) | persistido | id: INTEGER<br>session_id: INTEGER<br>from_point_id: INTEGER<br>to_point_id: INTEGER<br>kind: TEXT<br>status: TEXT<br>confirmation_origin: TEXT<br>confirmed_at: TEXT |
| [cadastro.signal_points](../../sistema-atual/dominio/instalacao/ponto-sinal.md) | persistido | id: INTEGER<br>type: TEXT<br>label: TEXT<br>direction: TEXT<br>device_id: INTEGER<br>equipment_id: INTEGER<br>person_id: INTEGER<br>monitor_return_id: INTEGER<br>channel: INTEGER |
| [cadastro.team_member_roles](../../sistema-atual/dominio/pessoas/papel-integrante.md) | persistido | team_id: INTEGER<br>person_id: INTEGER<br>role_id: INTEGER |
| [cadastro.team_members](../../sistema-atual/dominio/pessoas/integrante-equipe.md) | persistido | team_id: INTEGER<br>person_id: INTEGER |
| [cadastro.teams](../../sistema-atual/dominio/pessoas/equipe.md) | persistido | id: INTEGER<br>name: TEXT |
| [cadastro.voice_proposals](../../sistema-atual/dominio/sessoes/proposta-voz.md) | persistido | id: INTEGER<br>session_id: INTEGER<br>phrase: TEXT<br>origin: TEXT<br>person_id: INTEGER<br>equipment_id: INTEGER<br>channel: INTEGER<br>status: TEXT<br>assignment_id: INTEGER |
| [modelo.banda_equalizacao](mesa/processamentos/banda-equalizacao.md) | proposto | codigo: texto<br>frequenciaHz: numero<br>ganhoDb: numero<br>q: numero<br>tipo: texto |
| [modelo.canal](mesa/canal.md) | proposto | id: identificador<br>codigo: texto<br>nome: texto<br>cor: representacao de cor<br>entradaDigital: referencia<br>ganho: controle de ganho<br>equalizador: modelo.equalizador_parametrico<br>filtroPassaAltas: modelo.filtro_passa_altas<br>filtroPassaBaixas: modelo.filtro_passa_baixas<br>deEsser: modelo.de_esser<br>gate: modelo.gate<br>compressor: modelo.compressor<br>efeitos: visao de envios a processadores de efeito<br>sintetizador: processamento ou referencia<br>mute: controle de ativacao<br>pan: controle de posicionamento<br>envios: visao de referencias a modelo.envio<br>vinculosEstereo: visao de referencias a modelo.vinculo_estereo |
| [modelo.canal_captura](voz/canal-captura.md) | proposto | entrada: referencia a modelo.entrada_audio_sistema<br>identificador: identificador<br>nome: texto<br>canalMesa: referencia a modelo.canal |
| [modelo.capacidade_mesa](../integracoes/capacidade-mesa.md) | proposto | mesa: referencia a modelo.equipamento_mesa<br>recurso: identificador de recurso tipado<br>operacao: identificador de operacao tipada<br>suporteMesa: texto<br>suporteAdapter: texto<br>restricoes: estrutura tipada a definir<br>evidencia: referencia a evidencia |
| [modelo.colecao_configuracoes_mesa](mesa/colecao-configuracoes.md) | proposto | mesa: referencia a modelo.equipamento_mesa<br>identificacaoNativa: identificador<br>nome: texto<br>configuracoes: colecao de referencias a modelo.configuracao_salva_mesa |
| [modelo.compressor](mesa/processamentos/compressor.md) | proposto | ativo: booleano<br>thresholdDb: numero<br>ratio: numero ou infinito<br>attackMs: numero<br>releaseMs: numero<br>makeupGainDb: numero<br>knee: valor de knee<br>holdMs: numero |
| [modelo.conexao_portas](instalacao/conexao-portas.md) | proposto | extremidadeA: objeto de referencia a porta embutida<br>extremidadeA.equipamento: referencia a modelo.equipamento<br>extremidadeA.porta: identificador local<br>extremidadeB: objeto de referencia a porta embutida<br>extremidadeB.equipamento: referencia a modelo.equipamento<br>extremidadeB.porta: identificador local<br>sentidoSinal: valor de sentido a definir |
| [modelo.configuracao_salva_mesa](mesa/configuracao-salva.md) | proposto | mesa: referencia a modelo.equipamento_mesa<br>identificacaoNativa: identificador<br>nome: texto<br>tipoNativo: texto<br>escopo: descricao estruturada a definir<br>colecaoNativa: referencia a definir |
| [modelo.de_esser](mesa/processamentos/de-esser.md) | proposto | ativo: booleano<br>frequenciaHz: numero<br>thresholdDb: numero<br>ratio: numero ou infinito |
| [modelo.entrada_audio_sistema](voz/entrada-audio.md) | proposto | identificador: identificador<br>nome: texto<br>tipo: texto<br>canais: colecao de referencias a modelo.canal_captura<br>equipamento: referencia a modelo.equipamento<br>provider: referencia a contrato de captura |
| [modelo.entrada_digital](mesa/entrada-digital.md) | proposto | id: identificador<br>codigo: texto<br>nome: texto |
| [modelo.envio](mesa/envio.md) | proposto | canal: referencia<br>saida: referencia<br>fader: controle de nivel<br>pan: controle de posicionamento opcional<br>mute: controle<br>prePosFader: controle<br>pontoCaptacao: controle ou referencia |
| [modelo.equalizador_grafico](mesa/processamentos/equalizador-grafico.md) | proposto | ativo: booleano<br>bandas: lista de objetos embutidos<br>bandas.frequenciaHz: numero<br>bandas.ganhoDb: numero |
| [modelo.equalizador_parametrico](mesa/processamentos/equalizador.md) | proposto | ativo: booleano<br>bandas: lista ordenada de modelo.banda_equalizacao<br>modo: texto |
| [modelo.equipamento](equipamentos/equipamento.md) | proposto | nome: texto<br>tipo: texto ou tipo a definir<br>portas: lista de objetos embutidos<br>portas.codigo: texto<br>portas.nome: texto<br>portas.funcaoAudio: texto |
| [modelo.equipamento_conector](equipamentos/equipamento-conector.md) | proposto | tipo: texto ou tipo a definir<br>nome: texto<br>portas: lista de porta embutida<br>conexoes: colecao de relacoes entre portas |
| [modelo.equipamento_entrada](equipamentos/equipamento-entrada.md) | proposto | tipo: texto ou tipo a definir<br>nome: texto<br>portas: lista de porta embutida |
| [modelo.equipamento_mesa](mesa/equipamento-mesa.md) | proposto | nome: texto<br>tipo: texto ou tipo a definir<br>ip: endereco IP<br>marca: texto<br>adapter: referencia ou identificacao<br>comandosAdapter: associacao<br>portas: lista de porta embutida<br>entradasDigitais: colecao de referencias<br>saidasDigitais: colecao de referencias<br>mapeamentosEntrada: colecao de relacoes<br>mapeamentosSaida: colecao de relacoes<br>canais: colecao de referencias<br>envios: colecao de referencias<br>vinculosEstereo: colecao de referencias<br>roteamentos: colecao de referencias<br>gruposMute: colecao de referencias a modelo.grupo_mute<br>gruposVisualizacao: colecao de referencias a modelo.grupo_visualizacao<br>gruposVca: colecao de referencias a modelo.grupo_vca<br>subgrupos: colecao de referencias a modelo.subgrupo_audio<br>gruposAutomix: colecao de referencias a modelo.grupo_automix<br>capacidades: colecao de referencias a modelo.capacidade_mesa |
| [modelo.equipamento_saida](equipamentos/equipamento-saida.md) | proposto | tipo: texto ou tipo a definir<br>nome: texto<br>portas: lista de porta embutida |
| [modelo.equipe](pessoas/equipe.md) | proposto | codigo: texto<br>nome: texto<br>integrantes: colecao de objetos embutidos<br>integrantes.pessoa: referencia a modelo.pessoa<br>integrantes.papeis: colecao de referencias a modelo.papel |
| [modelo.etapa_evento](eventos/etapa.md) | proposto | evento: referencia a modelo.evento<br>nome: texto<br>participantes: colecao de referencias a modelo.participante_evento<br>configuracoesMesa: colecao de referencias a modelo.configuracao_salva_mesa |
| [modelo.evento](eventos/evento.md) | proposto | codigo: texto<br>nome: texto<br>equipe: referencia a modelo.equipe<br>participantes: colecao de referencias a modelo.participante_evento<br>status: referencia a estado configuravel<br>usosEquipamento: colecao de referencias a modelo.uso_equipamento_evento<br>equipamentosPorParticipante: visao de referencias a modelo.uso_equipamento_evento<br>etapas: colecao de referencias a modelo.etapa_evento |
| [modelo.executor_operacoes_autorizadas](../aplicacao/executor-operacoes.md) | proposto | catalogo: dependencia de catalogo de operacoes tipadas<br>avaliadorAcesso: dependencia de avaliacao de acesso<br>despachante: dependencia de despacho explicito<br>confirmacao: dependencia de verificacao de confirmacao |
| [modelo.filtro_passa_altas](mesa/processamentos/passa-altas.md) | proposto | ativo: booleano<br>frequenciaCorteHz: numero<br>inclinacao: valor de inclinacao |
| [modelo.filtro_passa_baixas](mesa/processamentos/passa-baixas.md) | proposto | ativo: booleano<br>frequenciaCorteHz: numero<br>inclinacao: valor de inclinacao |
| [modelo.gate](mesa/processamentos/gate.md) | proposto | ativo: booleano<br>thresholdDb: numero ou menos infinito<br>attackMs: numero<br>holdMs: numero<br>releaseMs: numero<br>depthDb: numero ou menos infinito |
| [modelo.grupo_automix](mesa/grupos/grupo-automix.md) | proposto | codigo: identificador<br>nome: texto<br>ativo: booleano<br>membros: colecao de objetos embutidos<br>membros.canal: referencia a modelo.canal<br>membros.peso: numero<br>tempoResposta: controle ou referencia |
| [modelo.grupo_mute](mesa/grupos/grupo-mute.md) | proposto | codigo: identificador<br>nome: texto<br>membros: colecao de referencias a canais ou controles silenciaveis<br>ativo: booleano |
| [modelo.grupo_vca](mesa/grupos/grupo-vca.md) | proposto | codigo: identificador<br>nome: texto<br>membros: colecao de referencias a canais<br>nivel: controle de nivel<br>mute: controle de mute |
| [modelo.grupo_visualizacao](mesa/grupos/grupo-view.md) | proposto | codigo: identificador<br>nome: texto<br>membros: colecao de referencias a elementos de visualizacao |
| [modelo.interface_captura_audio](../integracoes/capturador-audio.md) | proposto | capacidades: contrato de capacidades |
| [modelo.origem_captura_voz](voz/origem-voz.md) | proposto | evento: referencia a modelo.evento<br>equipamento: referencia a modelo.equipamento<br>usoEquipamento: referencia a modelo.uso_equipamento_evento<br>comandosHabilitados: booleano<br>mesa: referencia a modelo.equipamento_mesa<br>viaCaptura: referencia ou identificacao<br>canalCaptura: referencia a modelo.canal_captura |
| [modelo.papel](pessoas/papel.md) | proposto | codigo: texto<br>nome: texto<br>acessos: visao de referencias a modelo.regra_acesso |
| [modelo.participante_evento](eventos/participante-evento.md) | proposto | evento: referencia a modelo.evento<br>pessoa: referencia a modelo.pessoa<br>papeis: colecao de referencias a modelo.papel |
| [modelo.permissao](acesso/permissao.md) | proposto | codigo: texto<br>nome: texto<br>operacao: referencia a operacao tipada<br>categoria: texto<br>acao: texto<br>campo: objeto embutido<br>campo.entidade: identificador de entidade<br>campo.nome: identificador de campo |
| [modelo.pessoa](pessoas/pessoa.md) | proposto | nome: texto<br>papeis: colecao de referencias a modelo.papel<br>equipamentos: colecao de referencias a modelo.equipamento |
| [modelo.processador_efeito](mesa/processamentos/processador-efeito.md) | proposto | id: identificador<br>tipo: texto<br>parametros: estrutura tipada por algoritmo<br>retorno: referencia |
| [modelo.regra_acesso](acesso/regra-acesso.md) | proposto | papel: referencia a modelo.papel<br>permissao: referencia a modelo.permissao<br>contexto: referencia a contexto configuravel<br>escopo: estrutura de alvos a definir |
| [modelo.roteamento_mesa](mesa/roteamento-mesa.md) | proposto | origem: referencia a ponto de sinal<br>destino: referencia a ponto de sinal<br>pontoCaptacao: referencia ou valor<br>via: identificacao de via |
| [modelo.saida_digital](mesa/saida-digital.md) | proposto | id: identificador<br>codigo: texto<br>nome: texto<br>tipo: tipo de saida<br>faderGeral: controle de nivel<br>equilibrioGeral: controle opcional de equilibrio<br>equalizadorGrafico: referencia ou objeto modelo.equalizador_grafico |
| [modelo.subgrupo_audio](mesa/grupos/subgrupo.md) | proposto | codigo: identificador<br>nome: texto<br>membros: colecao de referencias a fontes de audio<br>saida: referencia a saida ou barramento<br>nivel: controle de nivel<br>processamentos: colecao de referencias a processamentos |
| [modelo.uso_equipamento_evento](eventos/uso-equipamento-evento.md) | proposto | evento: referencia a modelo.evento<br>participante: referencia a modelo.participante_evento<br>equipamento: referencia a modelo.equipamento |
| [modelo.via_interna](instalacao/via-interna.md) | proposto | equipamento: referencia a modelo.equipamento_conector<br>portas: colecao de identificadores locais<br>sentidoSinal: valor de sentido a definir |
| [modelo.vinculo_estereo](mesa/vinculo-estereo.md) | proposto | id: identificador<br>tipo: tipo de vinculo<br>membros: referencias<br>lados: associacao opcional de referencia de membro a lado<br>parametrosVinculados: conjunto de referencias a parametros<br>ativo: booleano ou nulo |

## Referências não resolvidas

Referências declaradas sem contrato ou tabela correspondente no inventário; não são criadas entidades fictícias.

Nenhuma.
