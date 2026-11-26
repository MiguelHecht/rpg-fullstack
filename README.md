# Inventário de RPG — API REST + Interface Web

**Alunos:**
- Miguel Hecht Lemos Gouvêa
- Fábio Roberto Queiroz Costa Júnior

---

Sistema cliente-servidor com duas entidades relacionadas:

- **Backend:** API REST em Java 17 + Spring Boot 3 (Spring Web, Spring Data JPA, Bean Validation) com banco **H2**.
- **Frontend:** interface web em HTML5, CSS3 e JavaScript puro (Fetch API), que conversa com a API **exclusivamente por requisições HTTP**.

## Estrutura do projeto

```
rpg-fullstack/
├── backend/                      API Spring Boot
│   ├── pom.xml
│   ├── requests.http             requisições prontas (extensão REST Client do VS Code)
│   └── src/main/java/com/rpg/api/
│       ├── model/                entidades JPA (Item, Categoria) e enum Raridade
│       ├── repository/           interfaces JpaRepository
│       ├── controller/           endpoints REST
│       ├── exception/            exceções próprias + GlobalExceptionHandler
│       └── config/               CORS e carga inicial de categorias
└── frontend/                     Interface gráfica (cliente)
    ├── index.html
    ├── style.css
    └── app.js
```

## Como rodar

Pré-requisitos: **JDK 17+** e **Maven 3.6+**.

### 1) Backend (API)

```bash
cd backend
mvn spring-boot:run
```

A API sobe em **http://localhost:8081**. Espere a linha `Started RpgApiApplication`.
Na primeira execução as categorias Arma, Armadura, Poção, Acessório e Material são criadas automaticamente.
O banco H2 fica em `backend/data/` e o console web em http://localhost:8081/h2-console
(JDBC URL `jdbc:h2:file:./data/rpgdb`, usuário `sa`, senha vazia).

> Se a porta 8081 estiver ocupada, troque `server.port` em `backend/src/main/resources/application.properties`
> e `API_URL` no início de `frontend/app.js`.

### 2) Frontend (interface gráfica)

Com a API rodando, abra a interface de uma das formas:

- **VS Code:** instale a extensão *Live Server*, clique com o botão direito em `frontend/index.html` > **Open with Live Server**; ou
- abra o arquivo `frontend/index.html` diretamente no navegador (duplo clique).

A API libera CORS, então funciona em qualquer uma das opções.

## Entidades e relacionamento

**1 Categoria possui N Itens** (relacionamento `@ManyToOne` de Item para Categoria, com chave estrangeira `categoria_id` na tabela `itens`).

### Categoria (`categorias`)

| Campo | Tipo | Regras |
|---|---|---|
| id | Long | Chave primária, gerada automaticamente |
| nome | String | Obrigatório, 2 a 50 caracteres, único |

### Item (`itens`) — entidade principal

| Campo | Tipo | Regras |
|---|---|---|
| id | Long | Chave primária, gerada automaticamente |
| nome | String | Obrigatório, 2 a 100 caracteres, único |
| raridade | Enum | Obrigatório: COMUM, INCOMUM, RARO, EPICO, LENDARIO |
| preco | Decimal | Obrigatório, maior ou igual a 0 |
| nivelMinimo | Integer | Opcional, de 1 a 100 |
| categoria | Categoria | Obrigatória (chave estrangeira `categoria_id`) |

Ao listar ou buscar um item, a categoria completa já vem junto no JSON.

## Rotas da API

### Itens (CRUD completo)

| Método | Rota | Descrição | Sucesso |
|---|---|---|---|
| GET | /api/itens | Lista todos (filtro opcional `?nome=`) | 200 |
| GET | /api/itens/{id} | Busca por ID | 200 |
| POST | /api/itens | Cria item | 201 |
| PUT | /api/itens/{id} | Atualiza item completo | 200 |
| DELETE | /api/itens/{id} | Remove item | 204 |

### Categorias

| Método | Rota | Descrição | Sucesso |
|---|---|---|---|
| GET | /api/categorias | Lista todas (ordem alfabética) | 200 |
| GET | /api/categorias/{id} | Busca por ID | 200 |
| POST | /api/categorias | Cria categoria | 201 |
| DELETE | /api/categorias/{id} | Remove categoria (só se não tiver itens) | 204 |

### Erros

| Status | Quando acontece |
|---|---|
| 400 | Falha de validação, JSON inválido ou categoria informada não existe |
| 404 | ID inexistente |
| 409 | Nome duplicado ou exclusão de categoria que ainda tem itens |

## Exemplos de JSON

**POST /api/itens** — a categoria é enviada pelo `id`:

```json
{
  "nome": "Espada Flamejante",
  "raridade": "EPICO",
  "preco": 1500.00,
  "nivelMinimo": 20,
  "categoria": { "id": 1 }
}
```

Resposta `201 Created`:

```json
{
  "id": 1,
  "nome": "Espada Flamejante",
  "raridade": "EPICO",
  "preco": 1500.00,
  "nivelMinimo": 20,
  "categoria": { "id": 1, "nome": "Arma" }
}
```

**PUT /api/itens/1** — mesmo formato do POST. Resposta `200 OK` com o item atualizado.

**POST /api/categorias**

```json
{ "nome": "Grimório" }
```

Resposta `201 Created`: `{ "id": 6, "nome": "Grimório" }`

**Erro 400 (validação)** — `POST /api/itens` com `{ "nome": "", "preco": -5, "nivelMinimo": 500 }`:

```json
{
  "timestamp": "2026-11-23T10:00:00",
  "status": 400,
  "mensagem": "Erro de validação",
  "erros": {
    "nome": "O nome deve ter entre 2 e 100 caracteres",
    "raridade": "A raridade é obrigatória (COMUM, INCOMUM, RARO, EPICO ou LENDARIO)",
    "preco": "O preço não pode ser negativo",
    "nivelMinimo": "O nível mínimo deve ser no máximo 100",
    "categoria": "A categoria é obrigatória"
  }
}
```

**Erro 409** — `DELETE /api/categorias/1` com itens vinculados:

```json
{
  "timestamp": "2026-11-23T10:00:00",
  "status": 409,
  "mensagem": "Não é possível excluir a categoria 'Arma' porque existem itens vinculados a ela"
}
```

**Erro 404** — `GET /api/itens/999`: `{ "status": 404, "mensagem": "Item com id 999 não encontrado", ... }`

## Exemplos com cURL

```bash
curl -i http://localhost:8081/api/categorias

curl -i -X POST http://localhost:8081/api/itens -H "Content-Type: application/json" \
  -d '{"nome":"Espada Flamejante","raridade":"EPICO","preco":1500.00,"nivelMinimo":20,"categoria":{"id":1}}'

curl -i http://localhost:8081/api/itens
curl -i "http://localhost:8081/api/itens?nome=espada"

curl -i -X PUT http://localhost:8081/api/itens/1 -H "Content-Type: application/json" \
  -d '{"nome":"Espada Flamejante +1","raridade":"LENDARIO","preco":3000.00,"nivelMinimo":25,"categoria":{"id":1}}'

curl -i -X DELETE http://localhost:8081/api/itens/1
```

O arquivo `backend/requests.http` tem todas essas requisições (e os casos de erro) prontas para a extensão REST Client do VS Code.

## Interface gráfica

- **Listagem:** tabela com os itens, mostrando também o nome da categoria (dado da tabela relacionada), com busca por nome.
- **Cadastro/edição:** formulário com `<select>` de categoria preenchido pela API (`GET /api/categorias`). O botão **Editar** da tabela carrega o item no formulário.
- **Exclusão:** botão **Excluir** em cada linha (com confirmação). As categorias também podem ser criadas e excluídas na própria tela.
- **Tratamento de erros:** os erros 400 do backend aparecem embaixo de cada campo, em vermelho; erros 404 e 409 aparecem em uma faixa de mensagem (por exemplo, ao tentar excluir uma categoria com itens). Se a API estiver fora do ar, a tela mostra um aviso amigável e continua funcionando, sem travar. O botão Salvar fica desabilitado durante o envio.
