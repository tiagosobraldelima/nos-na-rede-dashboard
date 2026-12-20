# Dashboard de presenças e certificação — Projeto Nós na Rede

Dashboard estático para acompanhar presenças, dispensas, atestados e a situação de certificação por frequência das participantes do Projeto Nós na Rede.

O painel lê dados publicados em CSV pelo Google Sheets, calcula o critério de frequência no navegador e apresenta indicadores, filtros, gráficos e tabela detalhada. Ele foi pensado para publicação simples via GitHub Pages, sem backend próprio.

## Links

- Repositório: https://github.com/tiagosobraldelima/nos-na-rede-dashboard
- Dashboard público (GitHub Pages): https://tiagosobraldelima.github.io/nos-na-rede-dashboard/

## O que o painel oferece

- **Indicadores:** cursistas, turmas, municípios, educadores(as), presenças, faltas, frequência geral e situação de certificação.
- **Filtros:** turma, município, educador(a), situação, status de inscrição e perfil, além de busca por nome, número de inscrição, turma, município ou educador(a). Valores vazios ou "-" não aparecem como opção nos filtros de turma, município, educador(a) e status de inscrição.
- **Gráficos e tabelas:** com ordenação por coluna e lista de participantes não aptos.
- **Relatórios:** PDF, CSV e XLSX, sempre de acordo com os filtros e a busca ativos.
- **Identidade visual:** cores, fonte Archivo e elementos do [site oficial do projeto](https://brasilia.fiocruz.br/nosnarede/), com a régua institucional no rodapé.

## Fonte de dados

O dashboard lê uma planilha pública reduzida, "Nós na Rede - Base pública do dashboard (sem CPF)", publicada como CSV em duas abas:

- Presenças: https://docs.google.com/spreadsheets/d/e/2PACX-1vRMq562YxfihMGBIc_OtnDpO5Bz-AsA9WD2WTnxCoHV8-UpNC5JbfMfMkDWqNoaznRjhMIXe4gV8JSA/pub?gid=0&single=true&output=csv
- Perfil: https://docs.google.com/spreadsheets/d/e/2PACX-1vRMq562YxfihMGBIc_OtnDpO5Bz-AsA9WD2WTnxCoHV8-UpNC5JbfMfMkDWqNoaznRjhMIXe4gV8JSA/pub?gid=1001&single=true&output=csv

As abas puxam dados das planilhas originais por fórmula, escolhendo as colunas pelo nome. CPF, e-mail, telefone e PCD não são publicados. As duas bases são cruzadas pelo número de inscrição. Se uma dessas colunas for renomeada na planilha original, o nome precisa ser atualizado também na fórmula da planilha pública.

A planilha pública fica no drive compartilhado do projeto, na mesma pasta das originais. Ela é preenchida por fórmula e **não deve ser editada à mão nem apagada**: os lançamentos são feitos somente na planilha original de presenças.

Quando a planilha for atualizada no Google Sheets e a publicação em CSV refletir essa alteração, o dashboard passa a consumir os novos dados automaticamente.

### Privacidade

- Não são publicados: CPF, e-mail, telefone e PCD.
- Continuam públicos, porque o painel depende deles: nome, número de inscrição, status, turma, município, educador(a), presenças, raça/etnia, identidade de gênero e vínculo profissional.
- As planilhas originais não devem ser publicadas na web.

## Como funciona a atualização automática

O dashboard é uma página estática. Ao abrir a página, o navegador busca o CSV publicado no Google Sheets e recalcula os indicadores localmente.

Além da carga inicial, a página:

- consulta novamente a fonte CSV a cada 60 segundos;
- consulta novamente quando a aba ou janela volta a ficar ativa;
- reaplica filtros, cartões, gráficos e tabela quando detecta dados atualizados.

Como a fonte é uma publicação CSV do Google Sheets, pode haver um pequeno intervalo entre editar a planilha original e a versão publicada refletir a mudança.

## Regras de frequência e certificação

O cálculo implementado considera apenas o critério de frequência disponível nessa planilha.

Regras exatas:

- São 10 períodos presenciais no total.
- A pessoa precisa ter no mínimo 7 períodos válidos.
- `PRESENTE`, `DISPENSADO`, `ATESTADO MÉDICO` e a dispensa automática do 1º encontro contam como períodos válidos.
- `AUSENTE` não conta como período válido.
- Campos vazios em encontros posteriores ao 1º encontro ficam como sem registro.

Regras de contagem:

- Linhas reservadas da planilha, sem nome e sem inscrição, são ignoradas.
- Valores vazios ou "-" não entram no total de turmas, municípios e educadores(as).

Demais critérios de certificação, como questões e atividades de vivência, estão fora do cálculo porque não constam nessa planilha.

## Estrutura do código

- `index.html`: página do painel.
- `css/`: `base.css` (cores, fontes e medidas), `shell.css` (cabeçalho, filtros e rodapé), `insights.css` (indicadores e gráficos) e `tables.css` (tabelas).
- `src/`: leitura dos dados, regras de frequência, filtros, gráficos, tabelas e relatórios. Os links da base ficam em `src/config.js`.
- `assets/`: logo, régua institucional e demais imagens.
- `tests/`: testes automáticos, executados com `npm test`.
- `build_dashboard.py`: gerador antigo, obsoleto. Não é usado pelo site.

## Uso local

Na raiz do repositório, rode:

```bash
npm test
npm run serve
```

Depois de iniciar o servidor local, abra:

```text
http://localhost:8080
```

## Publicação via GitHub Pages

O projeto é publicado como site estático a partir da raiz do repositório.

Configuração recomendada no GitHub:

1. Faça merge das mudanças na branch `main`.
2. No repositório, acesse `Settings`.
3. Abra `Pages`.
4. Em `Build and deployment`, selecione `Source: Deploy from a branch`.
5. Configure `Branch: main`.
6. Configure `Folder: / (root)`.
7. Salve a configuração e aguarde o GitHub Pages concluir a publicação.

O arquivo de entrada publicado é `index.html`, localizado na raiz do repositório.

## Checklist de validação

Antes de publicar ou após alterar a planilha/fonte, valide:

- `npm test` passa sem falhas.
- `npm run serve` inicia o servidor local.
- A página abre em `http://localhost:8080`.
- Os dados carregam a partir da URL pública CSV correta.
- Os cartões e tabelas refletem 10 períodos presenciais e mínimo de 7 períodos válidos.
- `PRESENTE`, `DISPENSADO`, `ATESTADO MÉDICO` e dispensa automática do 1º encontro contam como válidos.
- `AUSENTE` não conta como válido.
- Vazios em encontros posteriores aparecem como sem registro.
- Filtros, busca, gráficos e tabela continuam funcionando.
- A publicação no GitHub Pages está configurada com `main` e `/ (root)`.

## Histórico de atualizações

| Data | Atualização | Pull request |
| --- | --- | --- |
| 20/12/2026 | Nova base pública sem CPF, e-mail e telefone; cruzamento pelo número de inscrição; CPF retirado da busca. | [nº 8](https://github.com/tiagosobraldelima/nos-na-rede-dashboard/pull/8) |
| 20/12/2026 | Régua institucional no rodapé e cabeçalho simplificado. | [nº 7](https://github.com/tiagosobraldelima/nos-na-rede-dashboard/pull/7) |
| 20/12/2026 | Relatórios seguem os filtros; lista de participantes não aptos; municípios sem o sufixo do estado; gráfico e indicadores repetidos removidos. | [nº 6](https://github.com/tiagosobraldelima/nos-na-rede-dashboard/pull/6) |
| 19/12/2026 | Linhas reservadas da planilha deixam de ser contadas (de 371 para 370 cursistas). | [nº 5](https://github.com/tiagosobraldelima/nos-na-rede-dashboard/pull/5) |
| 19/12/2026 | "-" sai dos filtros e das contagens de turmas, municípios e educadores(as). | [nº 4](https://github.com/tiagosobraldelima/nos-na-rede-dashboard/pull/4) |
| 19/12/2026 | "Não Informado" sai do filtro de educador(a). | [nº 3](https://github.com/tiagosobraldelima/nos-na-rede-dashboard/pull/3) |
| 19/12/2026 | Indicadores e análise complementar reorganizados. | [nº 2](https://github.com/tiagosobraldelima/nos-na-rede-dashboard/pull/2) |
| 19/12/2026 | Identidade visual alinhada ao site oficial, filtros fixos, tabelas com ordenação e menu "Baixar". | [nº 1](https://github.com/tiagosobraldelima/nos-na-rede-dashboard/pull/1) |
