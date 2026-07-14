# Biblioteca Escolar

Projeto final do semestre desenvolvido para a faculdade: um sistema web de controle de biblioteca escolar, com gerenciamento de livros e categorias e um painel com estatísticas do acervo.

## Funcionalidades

- Cadastro, edição e exclusão de livros
- Cadastro, edição e exclusão de categorias
- Busca de livros por título ou autor
- Filtro de livros por categoria
- Dashboard com total de livros e categorias
- Identificação da categoria com mais livros
- Cálculo do ano médio de publicação
- Validação dos formulários
- Relacionamento entre livros e categorias
- Interface responsiva em tema escuro

## Tecnologias utilizadas

- HTML5
- CSS3
- JavaScript
- PHP
- SQLite
- PDO

## Estrutura do projeto

```text
biblioteca-escolar/
├── api.php
├── index.html
├── script.js
├── style.css
└── README.md
```

## Como executar

Este projeto utiliza PHP e SQLite, por isso precisa ser executado por um servidor PHP.

### Requisitos

- PHP com a extensão PDO SQLite habilitada

### Passo a passo

1. Clone este repositório.
2. Entre na pasta do projeto.
3. Inicie o servidor:

```bash
php -S localhost:8000
```

4. Acesse no navegador:

```text
http://localhost:8000
```

O arquivo `banco.db` será criado automaticamente na primeira execução da API.

## Banco de dados

O sistema cria automaticamente as tabelas `categoria` e `livro`. Os livros são vinculados às categorias por uma chave estrangeira, com restrição para impedir a exclusão de categorias que ainda possuam livros cadastrados.

## Autor

Desenvolvido por [Luiz Evarisco](https://github.com/LuizEvarisco) como projeto acadêmico.
