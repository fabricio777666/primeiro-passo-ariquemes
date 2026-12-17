# Primeiro Passo • Ariquemes

[**Abrir o guia de Ariquemes, RO**](https://fabricio777666.github.io/primeiro-passo-ariquemes/)

Projeto independente para quem está começando a trabalhar ou vai dividir uma casa. Compare o custo por morador, procure empresas de tecnologia, explore vagas e trace o caminho entre uma região da cidade e uma empresa.

![Ilustração original de casas e uma loja em Ariquemes](site/assets/cidade.svg)

## Experimente

1. Em [**Moradia**](https://fabricio777666.github.io/primeiro-passo-ariquemes/#moradia), escolha o número de moradores e o limite do aluguel total. Em **Filtros** ajuste o tipo de imóvel, a quantidade mínima de quartos, o aluguel mínimo e o limite por pessoa. A divisão considera o aluguel anunciado, os encargos mensais conhecidos e a reserva mensal para o seguro anual. As demais despesas precisam ser informadas.
2. Confira disponibilidade, fotos, preço sem desconto e contato no anúncio original. Os desenhos são ilustrativos. Marcadores de moradia representam regiões aproximadas dos bairros.
3. Abra **Simular custos** e compare duas duplas com uma casa para quatro. O link compartilhado inclui os imóveis, o número de pessoas e os gastos coletivos. Renda e transporte individual ficam de fora. Se um imóvel sair da seleção, a simulação pede que você confira a substituição.
4. [**Vagas**](https://fabricio777666.github.io/primeiro-passo-ariquemes/#vagas) reúne anúncios externos de Ariquemes. Explore por área, tipo, modalidade, data, experiência e fonte. Você pode restringir a busca a salários divulgados e ordenar pelo prazo mais próximo. Confira a vaga original antes da candidatura. A lista de **Empresas** reúne contatos comerciais independentemente de haver vagas abertas.
5. [**Criar currículo**](https://fabricio777666.github.io/primeiro-passo-ariquemes/curriculo.html) monta o PDF diretamente no navegador. Abrir o editor a partir da ficha sugere o cargo. Campos vazios ficam de fora. Baixe o arquivo antes de fechar a página.
6. Em **Compartilhar filtros**, copie uma busca dinâmica, como [duas pessoas até R$ 1.500](https://fabricio777666.github.io/primeiro-passo-ariquemes/#moradia?pessoas=2&teto=1500) ou [vagas que dispensam experiência](https://fabricio777666.github.io/primeiro-passo-ariquemes/#vagas?experiencia=none). O link não leva o texto digitado.
7. Toque no coração para salvar opções. Em **Salvos**, escolha **Compartilhar lista**. O link contém os códigos dos itens selecionados. Quem recebe pode abrir as fichas e guardar os próprios favoritos, sem cadastro. Um aviso aparece quando uma opção sai do guia.

## Executar localmente

Python 3.11 ou superior. As dependências visuais já estão em `site/assets`. Não há necessidade de banco de dados ou conta.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory site
```

Abra [localhost:8080](http://127.0.0.1:8080). Para conferir o código e atualizar os dados em uma cópia de trabalho, use Python e Node.js 22 ou superior.

```sh
python -m unittest discover -s tests
node --test tests/model.test.mjs
python -m pip install playwright==1.66.0
python -m playwright install chromium
python tools/atualizar.py
```

O Playwright é usado apenas para consultar as páginas públicas do portal estadual em uma sessão nova. É possível aproveitar um navegador instalado indicando o caminho de seu executável em `PP_BROWSER`. As outras fontes usam a biblioteca padrão do Python.

## Origens e limites

| Fonte | Tratamento |
| --- | --- |
| [Emprego Certo](https://rondoniasocial.ro.gov.br/empregocerto/vagas) | Busca pública de Ariquemes, até seis páginas e 45 fichas por rodada. Consulta os prazos e o filtro de experiência do portal. Mantém empresas confidenciais em sigilo. A manifestação de interesse ocorre na conta do trabalhador no portal oficial. |
| [123Vagas](https://www.123vagas.com.br/vagas/ariquemes-ro) | Busca pública por cidade, até 50 registros. Recorte de até 45 dias com filtros de localidade, duplicação e área. O prazo final precisa ser conferido na origem. |
| [Agência Sertão](https://agenciasertao.com/empregos/ariquemes-ro) e [ContratadoAKI](https://contratadoaki.com.br/ro/ariquemes/) | Até três páginas por fonte. Confere a cidade e a data de cada anúncio. Fichas com cargo e empresa equivalentes podem compartilhar um cartão com links para mais de uma fonte. |
| [AD Imóveis](https://adimoveisro.com.br/aluguel/residencial/ariquemes/) | Páginas locais de casas, apartamentos e recortes por características. Exclui indicações de reserva. Agrupa fichas equivalentes e separa encargos encontrados. |
| [Aislan Santos](https://aislansantosimoveis.com.br/imovel/locacao/casa) | Dados estruturados dos catálogos de casas e apartamentos. Anúncios em Ariquemes com preço e dormitórios identificados. |
| Seleção manual | Referências públicas da Mendes & Campos, Bruni e OLX. Revisar `site/data/curadoria.json` antes de renovar a data. As fichas manuais expiram em 30 dias. |
| Diretório | Contatos de empresas pesquisados em 13/12/2026. Revisão manual em `site/data/empresas.json`. Apenas canais comerciais, sem dados de candidatos. |

Contamos anúncios, pois uma única publicação pode oferecer vários postos. O guia classifica áreas pelo título. A marcação **Sem experiência** exige indicação positiva da fonte. Anúncios com mais de 45 dias ou prazo conhecido vencido saem da busca. O índice guarda fatos resumidos e links. Não importa fotos, textos integrais nem contatos de locadores individuais. Confirme condições, disponibilidade, idade mínima e requisitos na origem. A seleção não cobre todos os anúncios da cidade.

## Atualização e publicação

O [fluxo do GitHub Actions](https://github.com/fabricio777666/primeiro-passo-ariquemes/actions/workflows/conferir.yml) roda em alterações na main, sob demanda e diariamente às 10h27 e 22h27 UTC (6h27 e 18h27 em Rondônia). O horário pode variar na fila do GitHub. O GitHub pode [desativar agendas após 60 dias sem atividade no repositório público](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows).

O fluxo testa o código, consulta as fontes e publica apenas a pasta `site` no GitHub Pages. O arquivo `feed.json` do repositório é uma cópia de referência. As atualizações entram no artefato publicado e no cache do fluxo. Se uma fonte falhar, o guia mantém a data original da cópia disponível e exibe um aviso. Leituras parciais têm aviso próprio. Se todas falharem, a publicação anterior permanece. O navegador oculta fontes de vagas com mais de quatro dias e de aluguéis com mais de seis dias sem coleta.

## Privacidade e atribuições

Favoritos são locais ao navegador. Não há cadastro, rastreamento de candidaturas, coleta de renda nem envio de mensagens. Mapas e links externos fazem requisições aos serviços indicados. Para sugerir um ajuste, [abra um relato público sem dados pessoais](https://github.com/fabricio777666/primeiro-passo-ariquemes/issues/new?template=ajuste.md).

- Coordenadas de bairros estimadas pela mediana dos pontos distintos no perímetro urbano de Ariquemes no [CNEFE 2022 do IBGE](https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/11_RO/). Apenas os agregados estão incluídos.
- Mapa © [colaboradores do OpenStreetMap](https://www.openstreetmap.org/copyright). [Leaflet 1.9.4](site/assets/LICENSE-leaflet.txt).
- [pdf-lib 1.17.1](site/assets/LICENSE-pdf-lib.txt) para exportar currículos no aparelho, com impressão pelo navegador para caracteres não suportados.
- [Plus Jakarta Sans](site/assets/OFL-Jakarta.txt), distribuída por Fontsource. Ilustrações vetoriais próprias.

