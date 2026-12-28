<?php
/**
 * Lightweight behavioral tests for API-origin validation without a WordPress install.
 */

define('ABSPATH', __DIR__);
define('ODEI_QUANT_ALLOWED_API_HOSTS', ['API.ODEIQUANT.EXAMPLE']);
$GLOBALS['odei_test_settings'] = [
    'api_origin' => 'https://api.odeiquant.example',
    'connection_state' => 'not_connected',
];
$GLOBALS['odei_test_errors'] = [];

function register_activation_hook(...$args): void {}
function register_deactivation_hook(...$args): void {}
function add_action(...$args): void {}
function __(string $text, string $domain = ''): string { return $text; }
function wp_parse_url(string $url): array|false { return parse_url($url); }
function esc_url_raw(string $url): string { return $url; }
function untrailingslashit(string $value): string { return rtrim($value, '/'); }
function get_option(string $name, mixed $default = false): mixed {
    return $GLOBALS['odei_test_settings'] ?? $default;
}
function add_settings_error(string $setting, string $code, string $message): void {
    $GLOBALS['odei_test_errors'][] = [$setting, $code, $message];
}

require dirname(__DIR__) . '/odei-quant.php';

function assert_same(mixed $expected, mixed $actual, string $message): void {
    if ($expected !== $actual) {
        fwrite(STDERR, $message . PHP_EOL . 'Expected: ' . var_export($expected, true) . PHP_EOL . 'Actual: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

function assert_rejected(string $origin): void {
    $result = ODEI_Quant_Connect::sanitize_settings(['api_origin' => $origin]);
    assert_same('https://api.odeiquant.example', $result['api_origin'], 'Rejected origin must preserve the previous configured origin.');
    assert_same('not_connected', $result['connection_state'], 'Rejected origin must remain disconnected.');
    assert_same('1', $result['schema_version'], 'Rejected settings must retain the schema version.');
}

$valid = ODEI_Quant_Connect::sanitize_settings(['api_origin' => 'https://api.odeiquant.example/']);
assert_same('https://api.odeiquant.example', $valid['api_origin'], 'Valid allowlisted origin should be normalized.');
assert_same('1', $valid['schema_version'], 'Valid settings must retain the schema version.');

assert_rejected('http://api.odeiquant.example');
assert_rejected('https://api.odeiquant.example/base-path');
assert_rejected('https://api.odeiquant.example?next=https://evil.example');
assert_rejected('https://api.odeiquant.example#fragment');
assert_rejected('https://user:pass@api.odeiquant.example');
assert_rejected('https://api.odeiquant.example:8443');
assert_rejected('https://evil.example');

$empty = ODEI_Quant_Connect::sanitize_settings(['api_origin' => '']);
assert_same('', $empty['api_origin'], 'Empty origin should clear the configuration.');
assert_same('1', $empty['schema_version'], 'Clearing settings must retain the schema version.');

echo "WordPress API-origin validation tests passed." . PHP_EOL;
