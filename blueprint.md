Acho que um projeto ideal é um que tenha fluxo de negócio real, várias integrações e uma UI rica, mas que ainda caiba em um fim de semana de desenvolvimento.

## Projeto: CyberStore

Uma plataforma para vender produtos digitais (scripts de FiveM, mapas, veículos, assets, etc.).

Parece simples, mas envolve praticamente tudo que um sistema profissional usa.

---

# Stack

### Front-end

* HTML
* CSS (arquitetura organizada)
* JavaScript ES6+
* Web Components (opcional)
* Fetch API
* Vite (apenas para facilitar desenvolvimento)

Nada de React.

---

### Back-end

* Fastify
* MySQL
* JWT
* bcrypt
* Zod
* Stripe ou Mercado Pago

---

# Funcionalidades

## Landing Page

* Hero
* Produtos em destaque
* Categorias
* Pesquisa
* Carrinho lateral
* Login
* Cadastro

---

## Autenticação

* Cadastro
* Login
* Logout
* Refresh Token
* Recuperar senha
* Alterar senha
* Confirmação por e-mail

---

## Área do usuário

Dashboard.

Pode:

* editar perfil
* trocar senha
* ver pedidos
* baixar produtos comprados
* favoritar produtos

---

## Loja

Lista de produtos.

Filtros:

* categoria
* preço
* popularidade

Ordenação

Pesquisa em tempo real

Paginação

---

## Produto

Página individual.

Tem:

* imagens
* descrição
* preço
* avaliações
* perguntas

---

## Carrinho

Adicionar

Remover

Alterar quantidade

Cupom

Resumo

Frete falso (apenas cálculo)

---

## Checkout

Fluxo completo.

Endereço

Resumo

Pagamento

Webhook

Pedido

---

## Pagamentos

Stripe ou Mercado Pago.

Fluxo real.

Webhook

Status:

* pendente
* pago
* cancelado
* estornado

---

## Painel Admin

CRUD completo.

Produtos

Categorias

Usuários

Pedidos

Cupons

Dashboard com estatísticas.

---

# API REST

Exemplo.

```
POST /auth/login

POST /auth/register

GET /products

GET /products/:id

POST /cart

POST /checkout

POST /payments/webhook

GET /orders

GET /me

PATCH /me

POST /admin/product

DELETE /admin/product/:id
```

---

# Banco de dados

Tabelas

```
users

addresses

products

categories

images

orders

order_items

payments

coupons

favorites

reviews

questions

answers

sessions
```

---

# Recursos interessantes

## Upload

Imagem do produto.

Cloudinary.

---

## Dashboard

Gráficos.

Receita

Vendas

Produtos vendidos

Usuários novos

---

## Busca

Pesquisa por nome.

LIKE

Filtros.

---

## Permissões

```
USER

ADMIN
```

Middleware.

---

## Middleware

Auth

Rate limit

Logs

Validation

---

## Validações

Zod.

Todas as rotas.

---

## Tratamento de erros

Classe AppError.

Error Handler global.

---

## Organização

```
src/

 routes/

 controllers/

 services/

 repositories/

 middlewares/

 utils/

 schemas/

 plugins/

 database/

 views/

 public/
```

---

# Front-end

Aqui é onde vocês podem evoluir bastante.

## Componentes

Navbar

Sidebar

Modal

Toast

Dropdown

Carousel

Accordion

Tabs

Tooltip

Loader

Skeleton

Dialog

Context Menu

Infinite Scroll

---

## JS

Fetch

Debounce

Throttle

Observer API

History API

Intersection Observer

LocalStorage

SessionStorage

Modules

Dynamic Imports

---

## CSS

Variables

Grid

Flex

Animations

Glassmorphism

Dark Mode

Theme Switch

Responsive

Container Queries

---

# Nível extra

Implementar:

* WebSocket para notificações
* Chat entre comprador e vendedor
* Sistema de notificações
* Busca instantânea
* Infinite Scroll
* Lazy Loading
* Compressão de imagens
* Cache

---

# Divisão entre vocês

### Dev Júnior

* HTML
* CSS
* páginas
* componentes
* formulários
* integração com API
* validações simples

---

### Dev Sênior

* arquitetura
* Fastify
* autenticação
* banco
* pagamentos
* webhooks
* middleware
* deploy

---

# O que vocês vão aprender

* Arquitetura de software
* Organização de projeto
* APIs REST
* JWT
* Cookies e sessões
* Upload de arquivos
* MySQL
* ORM
* Pagamentos
* Webhooks
* Segurança
* CRUDs complexos
* Renderização de páginas
* JavaScript moderno
* CSS avançado
* Deploy
* Git Flow
* Versionamento
* Tratamento de erros
* Boas práticas

Esse projeto tem uma complexidade semelhante à de um e-commerce profissional em escala reduzida: um desenvolvedor sênior consegue estruturar e implementar a maior parte em algumas horas, enquanto um desenvolvedor júnior terá contato com praticamente todas as áreas importantes do desenvolvimento web full stack, sem depender de frameworks de front-end.
