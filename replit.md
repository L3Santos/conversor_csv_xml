# NF-e CSV to XML Converter

Ferramenta para converter arquivos CSV contendo XMLs de NF-e (Nota Fiscal Eletrônica) em arquivos .xml individuais empacotados em um ZIP para download.

## Run & Operate

- `pnpm --filter @workspace/nfe-converter run dev` — frontend React/Vite (porta dinâmica, gerenciado pelo workflow)
- `cd artifacts/python_api && uvicorn main:app --host 0.0.0.0 --port 8000 --reload` — backend FastAPI Python
- `pnpm --filter @workspace/api-server run dev` — API server Node.js/Express (porta 8080)
- `pnpm run typecheck` — typecheck completo em todos os pacotes

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- **Frontend:** React + Vite (artifacts/nfe-converter) — roteado em `/`
- **Backend Python:** FastAPI + Uvicorn (artifacts/python_api) — roteado em `/python-api`
- **Backend Node.js:** Express 5 (artifacts/api-server) — roteado em `/api`
- DB: PostgreSQL + Drizzle ORM (não usado neste projeto ainda)
- Build: esbuild (CJS bundle para o servidor Node.js)

## Where things live

- `artifacts/nfe-converter/src/pages/Home.tsx` — página principal com upload, opções e resultados
- `artifacts/python_api/main.py` — lógica de conversão CSV → XMLs → ZIP (FastAPI)
- `artifacts/api-server/.replit-artifact/artifact.toml` — define ambos os serviços backend (Node.js e Python) e suas rotas de proxy

## Architecture decisions

- O processamento de CSV é feito inteiramente no Python via FastAPI, usando a lógica do script original (`csv_to_nfe_xml.py`).
- O resultado é um ZIP (não RAR) pois o Python stdlib inclui `zipfile` nativamente; RAR requer binário proprietário.
- O frontend usa `fetch` direto (sem React Query) para upload multipart + download de binário, pois hooks gerados não suportam respostas binárias.
- Stats de conversão são retornados via cabeçalhos HTTP customizados (`X-Stats-*`) para evitar stream duplo.
- Codificação UTF-8 com fallback para latin-1, comum em sistemas fiscais brasileiros.

## Product

- Upload de arquivo CSV via drag-and-drop ou clique
- Campo opcional para nome da coluna (usa primeira coluna por padrão)
- Toggle para validação de XML (ligado por padrão)
- Download automático do ZIP após conversão bem-sucedida
- Painel de estatísticas: XMLs gerados, linhas vazias, duplicatas, erros de validação

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- O campo `validate` em FastAPI conflita com atributo interno do Pydantic `BaseModel` — gera UserWarning mas funciona normalmente.
- Usar `FormLabel` fora de `<FormField>` causa crash de runtime no React (chama `useFormField` que requer contexto de formulário).
- A segunda entrada `[services.development]` no artifact.toml do api-server corresponde ao serviço Python API (segundo `[[services]]`).

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
