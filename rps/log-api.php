<?php
/**
 * RPS游戏日志记录API
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET');
header('Access-Control-Allow-Headers: Content-Type');

$logFile = '/var/www/games-lab/rps/logs/game_log.json';
$statsFile = '/var/www/games-lab/rps/logs/stats.json';

// 确保日志目录存在
$logDir = dirname($logFile);
if (!is_dir($logDir)) {
    mkdir($logDir, 0755, true);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        echo json_encode(['error' => 'Invalid JSON']);
        exit;
    }
    
    $action = $input['action'] ?? '';
    
    if ($action === 'log_game') {
        // 记录单局游戏
        $entry = [
            'timestamp' => date('Y-m-d H:i:s'),
            'playerMove' => $input['playerMove'],
            'aiMove' => $input['aiMove'],
            'result' => $input['result'], // 'win' = 玩家赢, 'lose' = AI赢, 'tie' = 平局
            'historyLength' => $input['historyLength'] ?? 0,
            'currentAgent' => $input['currentAgent'] ?? '',
            'sessionId' => $input['sessionId'] ?? substr(md5(time()), 0, 8)
        ];
        
        // 写入日志文件
        $logs = [];
        if (file_exists($logFile)) {
            $logs = json_decode(file_get_contents($logFile), true) ?: [];
        }
        $logs[] = $entry;
        
        // 只保留最近1000局
        if (count($logs) > 1000) {
            $logs = array_slice($logs, -1000);
        }
        
        file_put_contents($logFile, json_encode($logs, JSON_PRETTY_PRINT));
        
        // 更新统计
        updateStats($entry);
        
        echo json_encode(['success' => true, 'logged' => $entry]);
        
    } elseif ($action === 'get_stats') {
        // 获取统计信息
        if (file_exists($statsFile)) {
            $stats = json_decode(file_get_contents($statsFile), true) ?: [];
            echo json_encode(['success' => true, 'stats' => $stats]);
        } else {
            echo json_encode(['success' => true, 'stats' => []]);
        }
        
    } elseif ($action === 'get_logs') {
        // 获取最近日志
        $limit = $input['limit'] ?? 50;
        if (file_exists($logFile)) {
            $logs = json_decode(file_get_contents($logFile), true) ?: [];
            $logs = array_slice($logs, -$limit);
            echo json_encode(['success' => true, 'logs' => $logs]);
        } else {
            echo json_encode(['success' => true, 'logs' => []]);
        }
        
    } elseif ($action === 'reset_session') {
        // 重置会话（清空日志）
        if (file_exists($logFile)) {
            file_put_contents($logFile, '[]');
        }
        if (file_exists($statsFile)) {
            file_put_contents($statsFile, '[]');
        }
        echo json_encode(['success' => true]);
        
    } else {
        echo json_encode(['error' => 'Unknown action']);
    }
    
} else {
    // GET请求 - 显示日志页面
    if (file_exists($logFile)) {
        $logs = json_decode(file_get_contents($logFile), true) ?: [];
    } else {
        $logs = [];
    }
    
    if (file_exists($statsFile)) {
        $stats = json_decode(file_get_contents($statsFile), true) ?: [];
    } else {
        $stats = [];
    }
    
    echo json_encode([
        'totalGames' => count($logs),
        'stats' => $stats,
        'recentLogs' => array_slice($logs, -20)
    ]);
}

function updateStats($entry) {
    global $statsFile;
    
    $stats = [];
    if (file_exists($statsFile)) {
        $stats = json_decode(file_get_contents($statsFile), true) ?: [];
    }
    
    // 初始化统计
    if (!isset($stats['total'])) {
        $stats = [
            'total' => 0,
            'playerWins' => 0,
            'aiWins' => 0,
            'ties' => 0,
            'playerMoves' => ['R' => 0, 'P' => 0, 'S' => 0],
            'aiMoves' => ['R' => 0, 'P' => 0, 'S' => 0],
            'winStreak' => 0,
            'loseStreak' => 0,
            'maxWinStreak' => 0,
            'maxLoseStreak' => 0,
            'agents' => [],
            'hourlyStats' => []
        ];
    }
    
    // 更新统计
    $stats['total']++;
    
    if ($entry['result'] === 'win') {
        $stats['playerWins']++;
        $stats['winStreak']++;
        $stats['loseStreak'] = 0;
        $stats['maxWinStreak'] = max($stats['maxWinStreak'], $stats['winStreak']);
    } elseif ($entry['result'] === 'lose') {
        $stats['aiWins']++;
        $stats['loseStreak']++;
        $stats['winStreak'] = 0;
        $stats['maxLoseStreak'] = max($stats['maxLoseStreak'], $stats['loseStreak']);
    } else {
        $stats['ties']++;
        $stats['winStreak'] = 0;
        $stats['loseStreak'] = 0;
    }
    
    // 记录出招统计
    $stats['playerMoves'][$entry['playerMove']]++;
    $stats['aiMoves'][$entry['aiMove']]++;
    
    // 记录策略使用
    if ($entry['currentAgent']) {
        if (!isset($stats['agents'][$entry['currentAgent']])) {
            $stats['agents'][$entry['currentAgent']] = 0;
        }
        $stats['agents'][$entry['currentAgent']]++;
    }
    
    // 每小时统计
    $hour = substr($entry['timestamp'], 0, 13); // YYYY-MM-DD HH
    if (!isset($stats['hourlyStats'][$hour])) {
        $stats['hourlyStats'][$hour] = ['total' => 0, 'playerWins' => 0, 'aiWins' => 0];
    }
    $stats['hourlyStats'][$hour]['total']++;
    if ($entry['result'] === 'win') {
        $stats['hourlyStats'][$hour]['playerWins']++;
    } elseif ($entry['result'] === 'lose') {
        $stats['hourlyStats'][$hour]['aiWins']++;
    }
    
    file_put_contents($statsFile, json_encode($stats, JSON_PRETTY_PRINT));
}
?>