# Blog API

API REST de blog simples construída com **NestJS**, **TypeORM** e **PostgreSQL**. Inclui autenticação JWT para operações administrativas e uma interface web estática servida pelo próprio servidor.

---

## Funcionalidades

- Listagem e leitura pública de posts
- Criação, edição e remoção de posts (requer autenticação)
- Comentários públicos em posts
- Remoção de comentários (requer autenticação)
- Interface web estática (`/`) para leitura do blog
- Painel administrativo (`/admin.html`) para gerenciar posts
- Autenticação via JWT com credenciais de administrador configuráveis

---

## Tecnologias

| Camada       | Tecnologia                    |
|--------------|-------------------------------|
| Framework    | NestJS 10                     |
| Linguagem    | TypeScript 5                  |
| Banco de dados | PostgreSQL 16               |
| ORM          | TypeORM 0.3                   |
| Autenticação | JWT + Passport                |
| Validação    | class-validator               |
| Frontend     | HTML5, JavaScript (ESM) & Tailwind CSS |

---

## Pré-requisitos

- [Docker](https://docs.docker.com/get-docker/) 24+
- [Docker Compose](https://docs.docker.com/compose/) v2+

Para desenvolvimento local sem Docker:

- Node.js 20+
- PostgreSQL 16+

---

## Configuração de variáveis de ambiente

Copie o arquivo de exemplo e ajuste os valores:

```bash
cp .env.example .env
```

| Variável           | Descrição                              | Padrão               |
|--------------------|----------------------------------------|----------------------|
| `DB_USERNAME`      | Usuário do banco de dados              | `blog`               |
| `DB_PASSWORD`      | Senha do banco de dados                | `blog`               |
| `DB_NAME`          | Nome do banco de dados                 | `blog`               |
| `JWT_SECRET`       | Chave secreta para assinar os tokens   | `change_me_in_production` |
| `JWT_EXPIRATION`   | Tempo de expiração do token JWT        | `1d`                 |
| `ADMIN_USERNAME`   | Usuário administrador da aplicação     | `admin`              |
| `ADMIN_PASSWORD`   | Senha do administrador da aplicação    | `admin`              |
| `PGADMIN_EMAIL`    | E-mail de acesso ao pgAdmin            | `admin@blog.local`   |
| `PGADMIN_PASSWORD` | Senha de acesso ao pgAdmin             | `admin`              |

> **Atenção:** Em produção, altere obrigatoriamente `JWT_SECRET` e `ADMIN_PASSWORD` para valores fortes.

---

## Executando com Docker Compose

### 1. Subir todos os serviços

```bash
docker compose up --build
```

Na primeira execução o Docker irá:
1. Baixar as imagens do PostgreSQL e pgAdmin
2. Compilar a imagem da aplicação NestJS
3. Inicializar o banco de dados
4. Subir a aplicação assim que o banco estiver saudável

### 2. Verificar os serviços em execução

```bash
docker compose ps
```

### 3. Acessar os serviços

| Serviço       | URL                        | Descrição                    |
|---------------|----------------------------|------------------------------|
| Blog (frontend) | http://localhost:3000    | Interface web pública        |
| Admin panel   | http://localhost:3000/admin.html | Painel administrativo   |
| API REST      | http://localhost:3000      | Endpoints da API             |
| pgAdmin       | http://localhost:5050      | Gerenciador visual do banco  |

### 4. Parar os serviços

```bash
# Para e mantém os volumes (dados preservados)
docker compose down

# Para e remove os volumes (apaga todos os dados)
docker compose down -v
```

---

## Gerenciando o banco de dados com pgAdmin

1. Acesse **http://localhost:5050**
2. Faça login com as credenciais definidas em `PGADMIN_EMAIL` e `PGADMIN_PASSWORD`
3. Clique em **Add New Server** e preencha:
   - **Name:** blog (qualquer nome)
   - **Host:** `db`
   - **Port:** `5432`
   - **Username:** valor de `DB_USERNAME`
   - **Password:** valor de `DB_PASSWORD`

> Se preferir um gerenciador desktop (DBeaver, TablePlus, etc.), conecte em `localhost:5432` com as mesmas credenciais.

---

## Rebuild da imagem

```bash
# Rebuild completo da imagem da aplicação (sem usar cache)
docker compose build --no-cache app

# Rebuild e sobe apenas o app (banco e pgAdmin continuam rodando)
docker compose up --build app

# Rebuild forçando a recriação do container
docker compose up --build --force-recreate app

# Acompanhar logs em tempo real
docker compose logs -f app
```

---

## Desenvolvimento local (sem Docker)

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar o banco de dados

Suba apenas o PostgreSQL via Docker:

```bash
docker compose up db -d
```

Ou configure um PostgreSQL local e ajuste as variáveis no `.env`.

### 3. Iniciar em modo de desenvolvimento

```bash
npm run start:dev
```

O servidor reinicia automaticamente ao salvar arquivos.

### 4. Compilar para produção

```bash
npm run build
npm run start:prod
```

---

## API Reference

### Autenticação

#### `POST /auth/login`

Retorna um token JWT para uso nas rotas protegidas.

**Body:**
```json
{
  "username": "admin",
  "password": "sua-senha"
}
```

**Resposta:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

### Posts

> Rotas marcadas com 🔒 exigem o header `Authorization: Bearer <token>`.

| Método   | Rota          | Auth | Descrição               |
|----------|---------------|------|-------------------------|
| `GET`    | `/posts`      | —    | Lista todos os posts     |
| `GET`    | `/posts/:id`  | —    | Busca um post por ID     |
| `POST`   | `/posts`      | 🔒   | Cria um novo post        |
| `PUT`    | `/posts/:id`  | 🔒   | Atualiza um post         |
| `DELETE` | `/posts/:id`  | 🔒   | Remove um post           |

**Body para criar/atualizar post:**
```json
{
  "title": "Título do post",
  "body": "Conteúdo do post"
}
```

---

### Comentários

| Método   | Rota                     | Auth | Descrição                    |
|----------|--------------------------|------|------------------------------|
| `POST`   | `/posts/:id/comments`    | —    | Adiciona comentário ao post  |
| `DELETE` | `/comments/:id`          | 🔒   | Remove um comentário         |

**Body para criar comentário:**
```json
{
  "body": "Texto do comentário"
}
```

---

## Estrutura do projeto

```
blog/
├── public/                  # Frontend estático
│   ├── index.html           # Página principal do blog
│   ├── post.html            # Página de leitura de post
│   ├── admin.html           # Painel administrativo
│   └── js/
│       ├── api.js           # Funções de chamada à API
│       ├── index.js         # Lógica da página inicial
│       ├── post.js          # Lógica da página de post
│       └── admin.js         # Lógica do painel admin
├── src/
│   ├── auth/                # Módulo de autenticação (JWT)
│   ├── posts/               # Módulo de posts
│   ├── comments/            # Módulo de comentários
│   ├── config/              # Configuração do TypeORM
│   ├── app.module.ts        # Módulo raiz
│   └── main.ts              # Entry point da aplicação
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```
