# Primeiro Passo • Ariquemes

[**Abrir o guia de Ariquemes, RO**](https://fabricio777666.github.io/primeiro-passo-ariquemes/)

Projeto independente para quem está começando a trabalhar ou vai dividir uma casa. Compare o custo por morador, procure empresas de tecnologia, explore vagas e trace o caminho entre uma região da cidade e uma empresa.

![Ilustração original de casas e uma loja em Ariquemes](site/assets/cidade.svg)

## Experimente

1. Em **Moradia**, escolha o número de moradores e o limite do aluguel total. A divisão considera o aluguel anunciado, os encargos mensais conhecidos e a reserva mensal para o seguro anual. As demais despesas precisam ser informadas.
2. Confira disponibilidade, fotos, preço sem desconto e contato no anúncio original. Os desenhos são ilustrativos. Marcadores de moradia representam regiões aproximadas dos bairros.
3. Abra **Simular custos** e compare duas duplas com uma casa para quatro. O link compartilhado inclui os imóveis, o número de pessoas e os gastos coletivos. Renda e transporte individual ficam de fora. Se um imóvel sair da seleção, a simulação pede que você confira a substituição.
4. **Vagas** reúne anúncios externos. **Empresas** é um diretório de contatos comerciais. A presença de uma empresa no diretório não significa que ela esteja contratando.
5. Toque no coração para salvar opções. Em **Salvos**, filtre a seleção e escolha **Compartilhar lista**. O link contém só os códigos dos itens selecionados. Quem recebe pode abrir as fichas e guardar os próprios favoritos, sem cadastro. Os dados acompanham o catálogo, e um aviso aparece quando uma opção sai do guia.

## Executar localmente

Python 3.11 ou superior. As dependências visuais já estão em `site/assets`. Não há necessidade de banco de dados ou conta.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory site
```

Abra [localhost:8080](http://127.0.0.1:8080). Para conferir o código e atualizar os dados em uma cópia de trabalho, use Python e Node.js 22 ou superior.

```sh
python -m unittest discover -s tests
node --test tests/model.test.mjs
python tools/atualizar.py
```

## Origens e limites

| Fonte | Tratamento |
| --- | --- |
| [123Vagas](https://www.123vagas.com.br/vagas/ariquemes-ro) | Busca pública por cidade, até 50 registros. Recorte de até 45 dias com filtros de localidade, duplicação e área. O prazo final precisa ser conferido na origem. |
| [AD Imóveis](https://adimoveisro.com.br/aluguel/residencial/ariquemes/) | Primeira página de locações residenciais. Exclui indicações de reserva. Agrupa fichas equivalentes e separa encargos encontrados. |
| [Aislan Santos](https://aislansantosimoveis.com.br/imovel/locacao/casa) | Dados estruturados dos catálogos de casas e apartamentos. Anúncios em Ariquemes com preço e dormitórios identificados. |
| Seleção manual | Referências públicas da Mendes & Campos, Bruni e OLX. Revisar `site/data/curadoria.json` antes de renovar a data. As fichas manuais expiram em 30 dias. |
| Diretório | Contatos de empresas pesquisados em 13/12/2026. Revisão manual em `site/data/empresas.json`. Apenas canais comerciais, sem dados de candidatos. |

A coleta residencial automática tem limite de R$ 3.000. Guarda um índice resumido de fatos e links. Não importa fotos, textos integrais nem contatos de locadores individuais. A origem é responsável pelas informações e pelo contato. Não há garantia de cobertura, de preço ou de disponibilidade.

## Atualização e publicação

O [fluxo do GitHub Actions](https://github.com/fabricio777666/primeiro-passo-ariquemes/actions/workflows/conferir.yml) roda em alterações na main, sob demanda e diariamente às 10h27 UTC (6h27 em Rondônia). O horário pode variar na fila do GitHub. O GitHub pode [desativar agendas após 60 dias sem atividade no repositório público](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows).

O fluxo testa o código, consulta as fontes e publica apenas a pasta `site` no GitHub Pages. O arquivo `feed.json` do repositório é uma cópia de referência. As atualizações automáticas entram no artefato publicado. Falhas parciais mantêm a data original da cópia de referência e geram um aviso. Se todas falharem, a implantação anterior permanece. O navegador oculta buscas de vagas com mais de quatro dias e de aluguéis com mais de seis dias sem coleta.

## Privacidade e atribuições

Favoritos são locais ao navegador. Não há cadastro, rastreamento de candidaturas, coleta de renda nem envio de mensagens. Mapas e links externos fazem requisições aos serviços indicados. Para sugerir um ajuste, [abra um relato público sem dados pessoais](https://github.com/fabricio777666/primeiro-passo-ariquemes/issues/new?template=ajuste.md).

- Coordenadas de bairros estimadas pela mediana dos pontos distintos no perímetro urbano de Ariquemes no [CNEFE 2022 do IBGE](https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/11_RO/). Apenas os agregados estão incluídos.
- Mapa © [colaboradores do OpenStreetMap](https://www.openstreetmap.org/copyright). [Leaflet 1.9.4](site/assets/LICENSE-leaflet.txt).
- [Plus Jakarta Sans](site/assets/OFL-Jakarta.txt), distribuída por Fontsource. Ilustrações vetoriais próprias.

