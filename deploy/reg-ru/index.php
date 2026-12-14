<?php
declare(strict_types=1);

// The host runs FastCGI. Route only to this account's private Next.js socket.
ini_set('display_errors', '0');
$uri = $_SERVER['REQUEST_URI'];
if (!preg_match('~^/(?!/)[^\x00-\x20\\\\]*$~D', $uri)) {
    http_response_code(400);
    exit;
}
if (($_SERVER['HTTPS'] ?? '') !== 'on' || strtolower($_SERVER['HTTP_HOST'] ?? '') !== 'greywiese.site') {
    header('Location: https://greywiese.site' . $uri, true, 308);
    exit;
}
// These screens submit via same-origin fetch. Block native submission before hydration.
if (preg_match('~^/(?:(ru|uk)/auth/(register|login|forgot|reset|verify)|admin/(login|security))(?:[/?]|$)~D', $uri)) {
    header("Content-Security-Policy: form-action 'none'");
}
$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'], true)) {
    http_response_code(405);
    exit;
}
// A stream would occupy a FastCGI worker for 55 seconds. EventSource treats 204
// as a stop signal, and the existing chat client then refreshes every five seconds.
if ($method === 'GET' && parse_url($uri, PHP_URL_PATH) === '/api/chat/events') {
    header('Cache-Control: no-store');
    http_response_code(204);
    exit;
}
$root = dirname(__DIR__, 2) . '/.greywiese';
$headers = [
    'Host: greywiese.site', 'X-Forwarded-Host: greywiese.site',
    'X-Forwarded-Proto: https', 'X-Forwarded-Port: 443',
    'X-Forwarded-For: ' . $_SERVER['REMOTE_ADDR'], 'Expect:',
];
foreach (getallheaders() as $name => $value) {
    if (preg_match('/^(accept(-language)?|authorization|cache-control|content-type|cookie|if-(match|none-match|modified-since|range)|last-event-id|next-(action|router-(prefetch|state-tree|segment-prefetch)|url)|origin|range|referer|rsc|sec-fetch-(site|mode|dest)|user-agent|x-(csrf-token|requested-with|telegram-bot-api-secret-token))$/iD', $name)) {
        $headers[] = "$name: $value";
    }
}
$upstream = curl_init('http://greywiese.site' . $uri);
curl_setopt_array($upstream, [
    CURLOPT_UNIX_SOCKET_PATH => $root . '/run/portal.sock',
    CURLOPT_PROTOCOLS => CURLPROTO_HTTP,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_CUSTOMREQUEST => $method,
    CURLOPT_NOBODY => $method === 'HEAD',
    CURLOPT_CONNECTTIMEOUT => 3,
    CURLOPT_TIMEOUT => 65,
    CURLOPT_HEADERFUNCTION => static function ($ch, $line) {
        if (preg_match('~^HTTP/\S+ (\d{3})~', $line, $match)) {
            http_response_code((int)$match[1]);
        } elseif (str_contains($line, ':') && !preg_match('/^(connection|keep-alive|transfer-encoding|content-length|upgrade|server|x-powered-by):/i', $line)) {
            header(rtrim($line), false);
        }
        return strlen($line);
    },
    CURLOPT_WRITEFUNCTION => static function ($ch, $data) {
        echo $data;
        if (ob_get_level()) {
            ob_flush();
        }
        flush();
        return strlen($data);
    },
]);
if (in_array($method, ['POST','PUT','PATCH','DELETE'], true)) {
    curl_setopt($upstream, CURLOPT_POSTFIELDS, file_get_contents('php://input'));
}
if (!curl_exec($upstream) && !headers_sent()) {
    http_response_code(503);
    header('Cache-Control: no-store');
    header('Retry-After: 15');
}
