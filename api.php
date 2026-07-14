<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$db_path = __DIR__ . '/banco.db';

try {
    $pdo = new PDO('sqlite:' . $db_path);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec("PRAGMA foreign_keys = ON;");
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['erro' => 'Falha na conexão com o banco: ' . $e->getMessage()]);
    exit();
}

$pdo->exec("
    CREATE TABLE IF NOT EXISTS categoria (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome_categoria TEXT NOT NULL,
        descricao TEXT
    );

    CREATE TABLE IF NOT EXISTS livro (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT NOT NULL,
        autor TEXT NOT NULL,
        ano_publicacao INTEGER,
        categoria_id INTEGER NOT NULL,
        FOREIGN KEY (categoria_id) REFERENCES categoria(id) ON DELETE RESTRICT
    );
");

$action = isset($_GET['action']) ? $_GET['action'] : '';

switch ($action) {

    case 'listar_categorias':
        $stmt = $pdo->query("SELECT * FROM categoria ORDER BY nome_categoria ASC");
        echo json_encode($stmt->fetchAll());
        break;

    case 'listar_categorias_com_contagem':
        $stmt = $pdo->query("
            SELECT c.id, c.nome_categoria, c.descricao,
                   COUNT(l.id) AS total_livros
            FROM categoria c
            LEFT JOIN livro l ON l.categoria_id = c.id
            GROUP BY c.id
            ORDER BY c.nome_categoria ASC
        ");
        echo json_encode($stmt->fetchAll());
        break;

    case 'estatisticas':
        $totalLivros = $pdo->query("SELECT COUNT(*) FROM livro")->fetchColumn();
        $totalCats   = $pdo->query("SELECT COUNT(*) FROM categoria")->fetchColumn();
        $catMaior    = $pdo->query("
            SELECT c.nome_categoria, COUNT(l.id) AS qtd
            FROM categoria c
            LEFT JOIN livro l ON l.categoria_id = c.id
            GROUP BY c.id ORDER BY qtd DESC LIMIT 1
        ")->fetch();
        $anoMedio = $pdo->query("SELECT ROUND(AVG(ano_publicacao)) FROM livro WHERE ano_publicacao IS NOT NULL")->fetchColumn();
        echo json_encode([
            'total_livros'      => (int)$totalLivros,
            'total_categorias'  => (int)$totalCats,
            'categoria_maior'   => $catMaior ? $catMaior['nome_categoria'] : null,
            'maior_qtd'         => $catMaior ? (int)$catMaior['qtd'] : 0,
            'ano_medio'         => $anoMedio ? (int)$anoMedio : null,
        ]);
        break;

    case 'cadastrar_categoria':
        $dados = json_decode(file_get_contents('php://input'), true);
        $nome = isset($dados['nome_categoria']) ? trim($dados['nome_categoria']) : '';
        $desc = isset($dados['descricao']) ? trim($dados['descricao']) : '';

        if (empty($nome)) {
            http_response_code(400);
            echo json_encode(['erro' => 'Nome da categoria é obrigatório.']);
            break;
        }

        $stmt = $pdo->prepare("INSERT INTO categoria (nome_categoria, descricao) VALUES (?, ?)");
        $stmt->execute([$nome, $desc]);
        echo json_encode(['sucesso' => 'Categoria cadastrada com sucesso!', 'id' => $pdo->lastInsertId()]);
        break;

    case 'atualizar_categoria':
        $dados = json_decode(file_get_contents('php://input'), true);
        $id = isset($dados['id']) ? intval($dados['id']) : 0;
        $nome = isset($dados['nome_categoria']) ? trim($dados['nome_categoria']) : '';
        $desc = isset($dados['descricao']) ? trim($dados['descricao']) : '';

        if (!$id || empty($nome)) {
            http_response_code(400);
            echo json_encode(['erro' => 'ID e nome da categoria são obrigatórios.']);
            break;
        }

        $stmt = $pdo->prepare("UPDATE categoria SET nome_categoria = ?, descricao = ? WHERE id = ?");
        $stmt->execute([$nome, $desc, $id]);
        echo json_encode(['sucesso' => 'Categoria atualizada com sucesso!']);
        break;

    case 'excluir_categoria':
        $dados = json_decode(file_get_contents('php://input'), true);
        $id = isset($dados['id']) ? intval($dados['id']) : 0;

        if (!$id) {
            http_response_code(400);
            echo json_encode(['erro' => 'ID inválido.']);
            break;
        }

        try {
            $stmt = $pdo->prepare("DELETE FROM categoria WHERE id = ?");
            $stmt->execute([$id]);
            echo json_encode(['sucesso' => 'Categoria excluída com sucesso!']);
        } catch (PDOException $e) {
            http_response_code(400);
            echo json_encode(['erro' => 'Não é possível excluir: existem livros vinculados a esta categoria.']);
        }
        break;

    case 'listar_livros':
        $stmt = $pdo->query("
            SELECT l.id, l.titulo, l.autor, l.ano_publicacao, l.categoria_id, c.nome_categoria
            FROM livro l
            INNER JOIN categoria c ON l.categoria_id = c.id
            ORDER BY l.titulo ASC
        ");
        echo json_encode($stmt->fetchAll());
        break;

    case 'cadastrar_livro':
        $dados = json_decode(file_get_contents('php://input'), true);
        $titulo = isset($dados['titulo']) ? trim($dados['titulo']) : '';
        $autor = isset($dados['autor']) ? trim($dados['autor']) : '';
        $ano = isset($dados['ano_publicacao']) ? intval($dados['ano_publicacao']) : null;
        $cat_id = isset($dados['categoria_id']) ? intval($dados['categoria_id']) : 0;

        if (empty($titulo) || empty($autor) || !$cat_id) {
            http_response_code(400);
            echo json_encode(['erro' => 'Título, autor e categoria são obrigatórios.']);
            break;
        }

        if ($ano && ($ano < 1000 || $ano > date('Y'))) {
            http_response_code(400);
            echo json_encode(['erro' => 'Ano de publicação inválido.']);
            break;
        }

        $stmt = $pdo->prepare("INSERT INTO livro (titulo, autor, ano_publicacao, categoria_id) VALUES (?, ?, ?, ?)");
        $stmt->execute([$titulo, $autor, $ano ?: null, $cat_id]);
        echo json_encode(['sucesso' => 'Livro cadastrado com sucesso!', 'id' => $pdo->lastInsertId()]);
        break;

    case 'atualizar_livro':
        $dados = json_decode(file_get_contents('php://input'), true);
        $id = isset($dados['id']) ? intval($dados['id']) : 0;
        $titulo = isset($dados['titulo']) ? trim($dados['titulo']) : '';
        $autor = isset($dados['autor']) ? trim($dados['autor']) : '';
        $ano = isset($dados['ano_publicacao']) ? intval($dados['ano_publicacao']) : null;
        $cat_id = isset($dados['categoria_id']) ? intval($dados['categoria_id']) : 0;

        if (!$id || empty($titulo) || empty($autor) || !$cat_id) {
            http_response_code(400);
            echo json_encode(['erro' => 'Todos os campos são obrigatórios.']);
            break;
        }

        $stmt = $pdo->prepare("UPDATE livro SET titulo = ?, autor = ?, ano_publicacao = ?, categoria_id = ? WHERE id = ?");
        $stmt->execute([$titulo, $autor, $ano ?: null, $cat_id, $id]);
        echo json_encode(['sucesso' => 'Livro atualizado com sucesso!']);
        break;

    case 'excluir_livro':
        $dados = json_decode(file_get_contents('php://input'), true);
        $id = isset($dados['id']) ? intval($dados['id']) : 0;

        if (!$id) {
            http_response_code(400);
            echo json_encode(['erro' => 'ID inválido.']);
            break;
        }

        $stmt = $pdo->prepare("DELETE FROM livro WHERE id = ?");
        $stmt->execute([$id]);
        echo json_encode(['sucesso' => 'Livro excluído com sucesso!']);
        break;

    default:
        http_response_code(400);
        echo json_encode(['erro' => 'Ação não reconhecida.']);
        break;
}
