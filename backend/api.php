<?php
// Smart Kitchen Quote backend. SQLite database, single state record.
// Deploy path: test.codeair.tech/smart-kitchen/api.php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

$db = new PDO('sqlite:' . __DIR__ . '/smart-kitchen.sqlite');
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->exec('CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL, updated_at TEXT NOT NULL)');
$db->exec('CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, kind TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL)');

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['health'])) { echo json_encode(['ok' => true, 'service' => 'smart-kitchen', 'time' => date('c')]); exit; }
    $row = $db->query('SELECT state, updated_at FROM app_state WHERE id = 1')->fetch(PDO::FETCH_ASSOC);
    echo json_encode($row ? ['ok' => true, 'state' => json_decode($row['state'], true), 'updated_at' => $row['updated_at']]
                          : ['ok' => true, 'state' => null]);
    exit;
}

$body = json_decode(file_get_contents('php://input'), true);
if (!isset($body['state']) || !is_array($body['state'])) {
    http_response_code(400); echo json_encode(['ok' => false, 'error' => 'state required']); exit;
}
$now = date('c');
$stmt = $db->prepare('INSERT INTO app_state (id, state, updated_at) VALUES (1, :s, :t)
                      ON CONFLICT(id) DO UPDATE SET state = :s, updated_at = :t');
$stmt->execute([':s' => json_encode($body['state']), ':t' => $now]);

// Mirror leads, clients and docs into records table for queryable storage.
$db->exec('DELETE FROM records');
$ins = $db->prepare('INSERT INTO records (id, kind, data, updated_at) VALUES (:id, :kind, :data, :t)');
foreach (['leads' => 'lead', 'clients' => 'client', 'docs' => 'doc'] as $key => $kind) {
    foreach (($body['state'][$key] ?? []) as $rec) {
        if (!empty($rec['id'])) $ins->execute([':id' => $rec['id'], ':kind' => $kind, ':data' => json_encode($rec), ':t' => $now]);
    }
}
echo json_encode(['ok' => true, 'saved_at' => $now]);
