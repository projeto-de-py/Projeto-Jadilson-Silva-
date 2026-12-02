# Deploy no Render + TiDB Cloud — guia passo a passo

Sistema completo em **um único serviço gratuito no Render** (API FastAPI +
frontend React na mesma origem) com banco no **TiDB Cloud Starter**
(MySQL-compatible). Não exige domínio próprio: o Render entrega HTTPS e o
subdomínio `*.onrender.com` automaticamente.

> **Por que um serviço só?** O frontend chama a API com
> `credentials: 'same-origin'` (`src/lib/api.js`) e a sessão vai em cookie
> `SameSite=Lax`. Em dois serviços (subdomínios diferentes) o cookie nunca
> seria enviado no fetch. Aqui API e SPA compartilham a origem — nenhum CORS
> extra, nenhum truque de cookie.

## O que é gratuito

| Item | Plano | Limite |
|---|---|---|
| Serviço no Render | Free | 750 h/mês (~1 serviço ligado o mês todo), spin-down após 15 min sem tráfego |
| Banco no TiDB Cloud | Starter | 5 GiB + 50M Request Units/mês |
| Domínio/HTTPS | incluso | `https://SEU-SUBDOMINIO.onrender.com` |
| **Custo total** | | **R$ 0** |

## 0. Pré-requisitos

- Conta no [GitHub](https://github.com) com este repositório (branch `main`).
- Conta no [Render](https://render.com) (sign up com GitHub).
- Conta no [TiDB Cloud](https://tidbcloud.com) (sign up com GitHub/Google).

## 1. TiDB Cloud — criar o banco

1. **Create Cluster** → tier **Starter** (Serverless, grátis) → cloud
   **AWS** → região **Oregon (us-west-2)** — a mesma do Render (`oregon` no
   `render.yaml`), para a latência API↔banco ser mínima.
2. Aguarde o cluster ficar `Available` (leva ~1 minuto).
3. Anote da tela **Connect**:
   - **Host**: `gateway01.us-west-2.prod.aws.tidbcloud.com`
   - **Port**: `4000`
   - **User**: `<PREFIXO>.root` — o usuário do TiDB **sempre leva o prefixo
     da instância** (algo como `3pTAoNNegb47Uc8.root`). Sem o prefixo, a
     conexão é recusada com erro `Missing user name prefix`.
   - **Password**: defina uma senha forte (ela não aparece de novo).
4. Abra o **SQL Editor** e crie o banco da aplicação (uma única vez):

   ```sql
   CREATE DATABASE advocacia CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

### 1.1 Montar o `DATABASE_URL`

Formato (uma linha só):

```
mysql+pymysql://<PREFIXO>.root:<SENHA_URL_ENCODED>@gateway01.us-west-2.prod.aws.tidbcloud.com:4000/advocacia?charset=utf8mb4&ssl_ca=/etc/ssl/certs/ca-certificates.crt
```

Regras importantes:

- **Senha com caracteres especiais precisa ser URL-encodeada** (a `@` da
  senha quebraria a URL):

  ```bash
  python -c "import urllib.parse; print(urllib.parse.quote_plus('SUA_SENHA'))"
  ```

- **`ssl_ca=/etc/ssl/certs/ca-certificates.crt` é o único parâmetro SSL**
  permitido. Ele liga a verificação completa (cadeia + hostname do certificado)
  usando a CA do sistema — que a imagem Docker instala
  (`backend`/`Dockerfile` raiz). **Não adicione** `ssl_verify_cert` nem
  `ssl_verify_identity` na URL: o SQLAlchemy repassa esses valores como
  *strings* e isso **sobrescreve o CA e desliga a verificação de hostname**.
  Sem `ssl_ca` nenhuma, o PyMySQL fica em modo `PREFERRED` — conecta sem
  verificar nada. (Formato testado contra o endpoint real do TiDB: com
  `ssl_ca` válido chega no handshake de usuário; com CA inexistente a
  conexão falha — ou seja, a verificação está ativa.)
- **Porta 4000** (não 3306).
- A aplicação recicla conexões do pool a cada 5 min
  (`pool_recycle=300` em `app/database.py`) porque o TiDB encerra conexões
  ociosas — não remova esse ajuste.

## 2. Render — subir o serviço (blueprint)

O repositório já contém o blueprint [`render.yaml`](../render.yaml) com tudo
configurado.

1. No painel do Render: **New → Blueprint** → conecte sua conta GitHub →
   selecione este repositório.
2. O Render detecta o `render.yaml` e mostra o serviço `jadilson-silva`
   (plano Free, região Oregon, Docker).
3. Preencha as variáveis marcadas como pendentes (elas usam `sync: false`,
   ou seja, só existem no painel, nunca no repositório):
   - **`DATABASE_URL`**: cole a string montada na seção 1.1.
   - **`ADMIN_SENHA_INICIAL`** *(opcional)*: senha fixa do admin inicial.
     Se deixar em branco, o seed gera uma senha aleatória e imprime **uma
     única vez** nos logs no primeiro deploy.
4. **Apply**. O Render clona o repositório, roda o build do `Dockerfile` da
   raiz (frontend + API) e sobe o serviço.
5. Aguarde o deploy ficar **Live**. Endereço:
   `https://jadilson-silva-<hash>.onrender.com` (o nome pode variar).

O que o `render.yaml` garante por você:

| Variável | Valor | Por quê |
|---|---|---|
| `APP_ENV` | `production` | ativa as travas de segurança (JWT forte, cookie `Secure`, `/docs` desativado) |
| `AUTH_COOKIE_SECURE` | `true` | o Render serve HTTPS; cookie só via HTTPS |
| `TRUST_PROXY_HEADERS` | `true` | rate limit usa o IP real vindo do proxy do Render |
| `IA_MASCARAR_NOMES` | `true` | nomes de pessoas mascarados antes de qualquer texto sair para a IA externa |
| `JWT_SECRET` | gerado pelo Render | 256 bits aleatórios, invisível no painel e fora do repositório |
| `DATABASE_URL` / `ADMIN_SENHA_INICIAL` | preenchidos no painel | segredos nunca versionados |
| `healthCheckPath` | `/health` | deploy só é considerado estável com a API respondendo |
| `autoDeployTrigger` | `checksPass` | push na `main` **não** sobe deploy com CI vermelha |

## 3. Primeiro acesso

1. **Logs** do serviço → procure a linha do seed no primeiro boot:

   ```
   Admin criado com sucesso (advogado principal):
     e-mail: admin@jadilson.adv
     senha : xxxxxxxxxx
   ```

   (Se você definiu `ADMIN_SENHA_INICIAL`, a senha é essa; o log mostrará
   apenas `Admin ja cadastrado` nos boots seguintes — o seed é idempotente
   e **nunca** regenera a senha de um admin já existente.)
2. Abra o endereço do serviço, faça login e **troque a senha** em
   Configurações → Usuários.
3. Smoke test manual:
   - `GET /health` → `{"status":"ok", ...}`
   - `GET /qualquer-rota-do-react` → devolve o `index.html` (SPA fallback)
   - `GET /docs` → **404** (desativado em produção)

## 4. O que acontece em cada deploy

O `CMD` do `Dockerfile` da raiz, a cada boot:

1. `alembic upgrade head` — aplica as migrações (idempotente);
2. `python -m app.seed` — garante o admin e as permissões (idempotente);
3. `uvicorn app.main:app --workers 1` — **um só worker**: rate limit e
   revogação de tokens moram em memória (`app/core/ratelimit.py`).

Atualizações: `git push origin main` → a CI roda (pytest, lint/build/test
do frontend, build da imagem) → **só com a CI verde o Render redesenha**.

## 5. Limitações do plano free (e o que fica de fora)

- **Spin-down após 15 min sem tráfego**: a primeira requisição seguinte
  acorda o serviço e pode levar ~30–60 s. Depois, tudo normal.
- **750 h/mês**: com um único serviço, dá para o mês todo com folga.
- **Rate limit e revogação de tokens são em memória**: um restart do
  serviço zera as janelas de rate limit e a blocklist de logout. Em
  produção real isso pede um Redis/Key Value — *fora do escopo atual*.
- **Ditado por voz (Whisper) indisponível**: `faster-whisper` não está no
  lock de dependências; a API sobe normalmente e a funcionalidade de
  transcrição responde com erro controlado (`TranscricaoIndisponivelError`).
- **Integrações opcionais** (OpenRouter, Autentique, Asaas, DataJud) ficam
  desligadas até você preencher as chaves correspondentes no painel do
  Render. O padrão é IA **simulada** (não chama nada externo).
- **Webhooks** (Autentique/Asaas) funcionam: o Render acorda o serviço com
  a requisição entrante.

## 6. Solução de problemas

| Sintoma | Causa / correção |
|---|---|
| Startup aborta: `Configuracao de seguranca invalida para PRODUCAO` | Alguma env de segurança fraca — confira as variáveis do `render.yaml` no painel |
| `Access denied ... user name prefix` | `DATABASE_URL` sem o `<PREFIXO>.` no usuário (TiDB exige o prefixo da instância) |
| `SSL: WRONG_VERSION_NUMBER` | Porta errada (use **4000**) ou `ssl_ca` ausente/errado na URL |
| Erro `1049 database not found` | Rode o `CREATE DATABASE advocacia` no SQL Editor do TiDB (seção 1, passo 4) |
| Erro `1045 password` / `incorrect password` | Senha da URL não URL-encodeada ou senha errada — recupere/gera nova no painel do TiDB |
| Página inicial lenta na primeira visita | Spin-down do plano free — é esperado; a requisição acorda o serviço |
| Push para `main` não gera deploy | `autoDeployTrigger: checksPass`: a CI está vermelha — corrija os jobs primeiro |
| Deploy entra em loop de restart | Veja os logs: em produção a API aborta com JWT fraco, cookie sem `Secure` ou `IA_PROVEDOR=openrouter` sem `OPENROUTER_API_KEY` |

## 7. Alternativa local (opcional)

Para rodar tudo em máquina local com MySQL completo existe o
`docker-compose.yml` na raiz (variáveis em [`.env.example`](../.env.example))
— ele **não** é mais o caminho de produção; o deploy oficial é este guia.
