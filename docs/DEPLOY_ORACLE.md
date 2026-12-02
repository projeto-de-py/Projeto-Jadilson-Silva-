# Deploy na Oracle Cloud — guia passo a passo

Este guia sobe o sistema completo em **uma VM da Oracle Cloud** com Docker
Compose, usando o **subdomínio grátis `<IP>.sslip.io`** para HTTPS (sem comprar
domínio, sem cartão — o certificado Let's Encrypt é automático).

## 1. O que vai rodar

```
Internet ──► Caddy (HTTPS, porta 80/443 do host)
                 │  só encaminha
                 ▼
           nginx do frontend (127.0.0.1:8080 no host — sem exposição pública)
                 │  /api e /health
                 ▼
           API FastAPI (interna:8000, 1 worker)  ──►  MySQL 8.4 (interno:3306, volume)
```

- **Só o Caddy é público.** MySQL e API não têm porta nenhuma aberta.
- O `.env` (segredos) fica apenas no host, com permissão restrita — nunca entra
  na imagem Docker nem no Git (`.dockerignore` + `.gitignore`).
- A API sobe com `APP_ENV=production`, cookie Secure e segredo JWT obrigatoriamente
  forte: se algo fraco escapar, ela **recusa iniciar** (fail-fast).

## 2. Pré-requisitos

| Item | Onde |
|---|---|
| Conta Oracle Cloud (Free tier) | https://cloud.oracle.com/free |
| SSH (Windows 10/11 tem `ssh` embutido) | PowerShell |
| Sem domínio | usaremos `https://SEU_IP.sslip.io` (grátis, sem cadastro) |

## 3. Passo 1 — criar a VM na Oracle Cloud

1. Console OCI → **Compute → Instances → Create instance**.
2. **Name:** `jadilson-prod`.
3. **Image:** Ubuntu 24.04 (ou a mais recente Ubuntu LTS).
4. **Shape:** `VM.Standard.A1.Flex` (ARM, grátis até 4 OCPU/24 GB) com
   **2 OCPU / 4 GB** — suficiente para MySQL + API + frontend. Se preferir x86,
   `VM.Standard.E5.Flex` com 1 OCPU/1 GB também roda.
5. **SSH key:** deixe "Generate a key pair" e **baixe o `.zip`** (dentro dele
   está a chave `..._key`; ela é necessária para conectar — guarde bem).
6. **Networking:** aceite a criação automática de VCN com subnet pública
   (opção "Create new virtual cloud network" com as defaults).
7. Na **Security List** da subnet (ou na regra de firewall da instância),
   libere entrada para **TCP 22, TCP 80 e TCP 443** de `0.0.0.0/0`.
8. **Create** e anote o **IP público** da instância.

## 4. Passo 2 — conectar e instalar Docker + Caddy

No PowerShell (use a chave `.key` baixada do OCI):

```powershell
ssh -i C:\caminho\chave.key ubuntu@SEU_IP
```

Na VM:

```bash
# Docker oficial (compose v2 incluso) + Caddy + git
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo apt-get install -y caddy

# Permitir rodar docker sem sudo (precisa relogar/abrir nova sessao)
sudo usermod -aG docker $USER
newgrp docker

docker --version && docker compose version && caddy version
```

## 5. Passo 3 — clonar o projeto e configurar os segredos

```bash
git clone https://github.com/projeto-de-py/Projeto-Jadilson-Silva-.git
cd Projeto-Jadilson-Silva-

cp .env.example .env
chmod 600 .env            # so o seu usuario le os segredos

# Gere os tres valores (cole a saida de cada um no .env):
openssl rand -hex 32      # -> JWT_SECRET
openssl rand -hex 16      # -> MYSQL_PASSWORD
openssl rand -hex 16      # -> MYSQL_ROOT_PASSWORD

nano .env                 # cole os valores acima
```

No `.env`, ajuste também:

```ini
CORS_ORIGINS=["https://SEU_IP.sslip.io"]   # coloque SEU IP real
```

Depois edite o `Caddyfile` (raiz do projeto) trocando `SEU_IP` pelo IP real:

```bash
nano Caddyfile            # primeira linha: 129.153.10.42.sslip.io { ... }
```

> **Não use caracteres especiais nas senhas** (`@`, `:`, `/` quebrariam a
> `DATABASE_URL`) — os `openssl rand -hex` acima geram exatamente o que é preciso.

## 6. Passo 4 — subir tudo

```bash
docker compose up -d --build
docker compose ps         # os 3 servicos devem ficar "healthy"/"running"
```

A API já roda as **migrações (até a 0017)** e o **seed do admin** automaticamente
a cada start. Pegue a senha gerada do admin:

```bash
docker compose logs backend | grep -A2 "senha"
```

Confira a migração aplicada:

```bash
docker compose exec backend alembic current
# esperado: 0017_assinaturas_documento_token (head)
```

## 7. Passo 5 — HTTPS automático (Caddy)

Instale o `Caddyfile` do projeto no sistema e ligue o Caddy:

```bash
sudo cp Caddyfile /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile   # deve imprimir "is valid"
sudo systemctl enable --now caddy
sudo systemctl restart caddy
sudo systemctl status caddy --no-pager
```

O Caddy detecta o host do `Caddyfile`, solicita o certificado Let's Encrypt na
primeira requisição e **renova sozinho** (nada de cron de certbot).

Abra no navegador: **`https://SEU_IP.sslip.io`** → tela de login.

## 8. Passo 6 — verificação final

| Checagem | Esperado |
|---|---|
| `https://SEU_IP.sslip.io/health` | `{"status":"ok","versao":"0.1.0"}` |
| Login `admin@jadilson.adv` + senha do seed | entra e troca a senha |
| Criar cliente, caso e prazo | grava e aparece na listagem |
| `https://SEU_IP.sslip.io/docs` | **404** (docs desativados em produção) |
| `docker compose exec backend alembic check` | sem divergências |
| CI no GitHub (3 jobs: backend, frontend, docker) | verde |

## 9. Operação no dia a dia

### Atualizar o sistema

```bash
cd ~/Projeto-Jadilson-Silva-
git pull
docker compose up -d --build     # rebuilda e reinicia sem downtime prolongado
```

### Backup do banco (cron diário)

```bash
mkdir -p ~/backups
crontab -e
```

Cole (troque o caminho se o repositório estiver em outro lugar):

```cron
0 3 * * * cd /home/ubuntu/Projeto-Jadilson-Silva- && mkdir -p ~/backups && docker compose exec -T db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction advocacia' | gzip > ~/backups/advocacia_$(date +\%F).sql.gz && find ~/backups -name '*.gz' -mtime +14 -delete
```

Restaure quando precisar:

```bash
gunzip -c ~/backups/advocacia_2026-12-03.sql.gz | docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" advocacia'
```

### Logs e status

```bash
docker compose ps
docker compose logs -f backend      # API (aqui aparece a senha do seed no start)
docker compose logs -f frontend
sudo journalctl -u caddy -f
```

## 10. Segurança — o que já vem travado

| Proteção | Como está garantida |
|---|---|
| Segredos fora do código | `.env` só no host (`chmod 600`), fora do Git e fora das imagens (`.dockerignore`) |
| Banco sem exposição | MySQL e API **sem porta pública** — só a rede interna do compose |
| HTTPS obrigatório | `AUTH_COOKIE_SECURE=true` forçado no compose; API recusa subir sem ele |
| JWT fraco recusado | default do repo rejeitado em produção (fail-fast em `app/config.py`) |
| CORS com curinga recusado | `*` em produção derruba o startup |
| Força bruta no login | rate limit por IP/e-mail (por isso **1 worker** — não suba com mais) |
| Cookie inseguro | HttpOnly + SameSite + Secure; CSRF double-submit em todo POST/PUT/PATCH/DELETE |
| Vazamento em erro | produção sem `/docs` e sem stack trace em 500 |
| Dados na IA | `IA_MASCARAR_NOMES=true` + máscara de CPF/CNPJ/e-mail/telefone sempre |
| Cadeia de privilégio | containers `backend`/`frontend` com `no-new-privileges`; API roda como usuário sem privilégio (uid 10001) |
| Logs não inundam o disco | `json-file` com teto de 10 MB × 3 arquivos por serviço |

**Regras operacionais:** nunca commite o `.env`; não exponha o MySQL para fora
(nem em teste); ao trocar `JWT_SECRET`, todas as sessões abertas são invalidadas
(comportamento esperado).

## 11. Opcionais

### Domínio próprio (depois)

Compre um domínio (Registro.br ~R$40/ano, Cloudflare, etc.), aponte o **A
record** para o IP da VM, troque a primeira linha do `Caddyfile` pelo domínio
(`meuescritorio.com.br { ... }`), ajuste `CORS_ORIGINS` no `.env` e reinstale a
configuração:

```bash
sudo cp Caddyfile /etc/caddy/Caddyfile && sudo systemctl restart caddy
docker compose up -d
```

### Ditado por voz (Whisper) na nuvem

Vem desligado por padrão (rota `/api/ia/transcrever` responde 503 — sem quebra).
Para ligar: remova a linha `requirements-voz.txt` do `backend/.dockerignore`,
adicione no `backend/Dockerfile` após o `pip install`:

```dockerfile
RUN python -m pip install -r requirements-voz.txt && python -m pip install faster-whisper==1.2.1
```

e suba de novo (`docker compose up -d --build`). O modelo (~480 MB) baixa na
primeira transcrição — considere um volume dedicado se for usar sempre.

### Integrações

Cole as chaves no `.env` (estão comentadas no template) e aponte os webhooks
para `https://SEU_IP.sslip.io/api/v1/webhooks/<provedor>`:

| Serviço | Variáveis |
|---|---|
| OpenRouter (IA) | `IA_PROVEDOR=openrouter` + `OPENROUTER_API_KEY` |
| Autentique (assinatura) | `AUTENTIQUE_API_TOKEN` + `AUTENTIQUE_WEBHOOK_SECRET` |
| Asaas (cobrança) | `ASAAS_API_KEY` + `ASAAS_WEBHOOK_TOKEN` (+ `ASAAS_API_URL` de produção) |
| DataJud (andamentos) | `DATAJUD_API_KEY` (chave pública do CNJ) |

## 12. Solução de problemas

| Sintoma | Causa / correção |
|---|---|
| `docker compose` para: *"Preencha MYSQL_PASSWORD"* | `.env` ausente ou incompleto na raiz — refaça o Passo 3 |
| API morre com *"Configuracao de seguranca invalida para PRODUCAO"* | A mensagem lista a variável culpada (JWT fraco, cookie, CORS `*`) — corrija no `.env` e `docker compose up -d` |
| `502 Bad Gateway` do Caddy | frontend ou backend não subiram: `docker compose ps` e `docker compose logs backend` |
| Nada acessa a VM (timeout) | porta fechada na Security List da Oracle (Passo 1, item 7) ou IP errado no `Caddyfile` |
| Certificado não emite | Caddy precisa da porta 80 liberada e o host do `Caddyfile` batendo com o endereço acessado — veja `sudo journalctl -u caddy -n 50` |
| Login volta para a tela após deploy | `JWT_SECRET` foi trocado (sessões antigas invalidadas) — faça login de novo |
| `Cannot connect to the Docker daemon` | faça `newgrup docker` (ou relogue) após o `usermod` |
| Senha do admin perdida | `docker compose logs backend \| grep senha` (só aparece no start em que o admin foi criado); se perdida, defina `ADMIN_SENHA_INICIAL` no `.env` e recrie a conta |
| Banco cheio / VM lenta | confira `df -h`, os backups e `docker system df` |

---

**Referências do repositório:** `docker-compose.yml` (orquestração),
`.env.example` (variáveis), `Caddyfile` (HTTPS), `backend/Dockerfile` e
`frontend/frontend-jadilson/Dockerfile` (imagens), `.github/workflows/ci.yml`
(job `docker` que valida os builds a cada push).
