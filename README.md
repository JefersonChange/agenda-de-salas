# Agenda de salas

Uma API e uma tela simples para reservar salas de reunião: salas, reservas e usuários.

- **Stack:** Node 22 com TypeScript (o Node roda os `.ts` direto), `node:test` e SQLite
  (`node:sqlite`). Nenhuma dependência para instalar.
- **Rodar:** `npm start` (porta 3000; `PORT` e `DB_PATH` mudam).
- **Testes:** `npm test`; ponta a ponta por HTTP: `npm run e2e`.
- **Subir com Docker:** `docker compose up -d --build`.

## Estrutura

| Caminho | O que é |
| --- | --- |
| `src/app.ts` | as rotas da API e a página |
| `src/routes/` | um arquivo por recurso, um handler exportado por rota |
| `src/rules/` | as regras das reservas, uma por arquivo (carregadas sozinhas) |
| `src/db.ts` | o esquema e os dados iniciais |
| `public/` | a tela (`index.html`, `app.js`, `style.css`) |
| `test/`, `e2e/` | os testes |
| `src/legacy/` | código antigo, fora do app; não use de modelo |

O backlog está em `docs/backlog/`.
