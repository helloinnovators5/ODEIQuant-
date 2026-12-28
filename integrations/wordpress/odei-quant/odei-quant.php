<?php
/**
 * Plugin Name: ODEI Quant Connect
 * Plugin URI: https://github.com/helloinnovators5/ODEIQuant-
 * Description: Connects WordPress sites to approved ODEI Quant ecosystem services.
 * Version: 0.1.0
 * Requires at least: 6.4
 * Requires PHP: 8.1
 * Author: ODEI Quant
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: odei-quant
 * Domain Path: /languages
 */

if (!defined('ABSPATH')) {
    exit;
}

define('ODEI_QUANT_CONNECT_VERSION', '0.1.0');
define('ODEI_QUANT_CONNECT_FILE', __FILE__);
define('ODEI_QUANT_CONNECT_OPTION', 'odei_quant_connect_settings');

final class ODEI_Quant_Connect
{
    private const SCHEMA_VERSION = '1';
    private const REST_NAMESPACE = 'odei-quant/v1';
    private const MAX_RESPONSE_BYTES = 262144;

    public static function boot(): void
    {
        register_activation_hook(ODEI_QUANT_CONNECT_FILE, [self::class, 'activate']);
        register_deactivation_hook(ODEI_QUANT_CONNECT_FILE, [self::class, 'deactivate']);
        add_action('admin_menu', [self::class, 'add_settings_page']);
        add_action('admin_init', [self::class, 'register_settings']);
        add_action('rest_api_init', [self::class, 'register_routes']);
    }

    public static function activate(): void
    {
        if (get_option(ODEI_QUANT_CONNECT_OPTION, false) === false) {
            add_option(ODEI_QUANT_CONNECT_OPTION, [
                'api_origin' => '',
                'connection_state' => 'not_connected',
                'schema_version' => self::SCHEMA_VERSION,
            ], '', false);
        }

        self::maybe_upgrade_schema();
    }

    public static function deactivate(): void
    {
        // Preserve settings and connection metadata; deactivation is not data deletion.
    }

    private static function maybe_upgrade_schema(): void
    {
        $settings = get_option(ODEI_QUANT_CONNECT_OPTION, []);
        if (!is_array($settings)) {
            $settings = [];
        }

        $settings = array_merge([
            'api_origin' => '',
            'connection_state' => 'not_connected',
        ], $settings);
        $settings['schema_version'] = self::SCHEMA_VERSION;
        update_option(ODEI_QUANT_CONNECT_OPTION, $settings, false);
    }

    public static function add_settings_page(): void
    {
        add_options_page(
            __('ODEI Quant Connect', 'odei-quant'),
            __('ODEI Quant', 'odei-quant'),
            'manage_options',
            'odei-quant-connect',
            [self::class, 'render_settings_page']
        );
    }

    public static function register_settings(): void
    {
        register_setting(
            'odei_quant_connect',
            ODEI_QUANT_CONNECT_OPTION,
            [
                'type' => 'array',
                'sanitize_callback' => [self::class, 'sanitize_settings'],
                'default' => ['api_origin' => '', 'connection_state' => 'not_connected'],
            ]
        );

        add_settings_section(
            'odei_quant_connection',
            __('Connection', 'odei-quant'),
            static function (): void {
                echo '<p>' . esc_html__(
                    'Configure an approved ODEI API origin. A saved origin does not authenticate or connect this site.',
                    'odei-quant'
                ) . '</p>';
            },
            'odei-quant-connect'
        );

        add_settings_field(
            'odei_quant_api_origin',
            __('ODEI API origin', 'odei-quant'),
            [self::class, 'render_api_origin_field'],
            'odei-quant-connect',
            'odei_quant_connection'
        );
    }

    private static function validated_api_origin(string $origin): ?string
    {
        $parts = wp_parse_url($origin);
        $allowed_hosts = defined('ODEI_QUANT_ALLOWED_API_HOSTS')
            && is_array(ODEI_QUANT_ALLOWED_API_HOSTS)
            ? ODEI_QUANT_ALLOWED_API_HOSTS
            : [];

        if (
            !is_array($parts)
            || strtolower((string) ($parts['scheme'] ?? '')) !== 'https'
            || empty($parts['host'])
            || isset($parts['user'])
            || isset($parts['pass'])
            || isset($parts['query'])
            || isset($parts['fragment'])
            || !in_array((string) ($parts['path'] ?? ''), ['', '/'], true)
            || (isset($parts['port']) && (int) $parts['port'] !== 443)
        ) {
            return null;
        }

        $host = strtolower(rtrim((string) $parts['host'], '.'));
        $normalized_allowed_hosts = array_map(
            static fn ($allowed_host): string => is_string($allowed_host)
                ? strtolower(rtrim(trim($allowed_host), '.'))
                : '',
            $allowed_hosts
        );

        if ($host === '' || !in_array($host, $normalized_allowed_hosts, true)) {
            return null;
        }

        return untrailingslashit(esc_url_raw($origin));
    }

    public static function sanitize_settings($input): array
    {
        $input = is_array($input) ? $input : [];
        $origin = isset($input['api_origin']) && is_string($input['api_origin'])
            ? trim($input['api_origin'])
            : '';

        if ($origin === '') {
            return [
                'api_origin' => '',
                'connection_state' => 'not_connected',
                'schema_version' => self::SCHEMA_VERSION,
            ];
        }

        $validated_origin = self::validated_api_origin($origin);

        if ($validated_origin === null) {
            add_settings_error(
                ODEI_QUANT_CONNECT_OPTION,
                'invalid_api_origin',
                __('The API origin must use HTTPS and match an administrator-configured ODEI API host allowlist.', 'odei-quant')
            );
            $existing = get_option(ODEI_QUANT_CONNECT_OPTION, []);
            return [
                'api_origin' => is_array($existing) ? (string) ($existing['api_origin'] ?? '') : '',
                'connection_state' => 'not_connected',
                'schema_version' => self::SCHEMA_VERSION,
            ];
        }

        return [
            'api_origin' => $validated_origin,
            'connection_state' => 'not_connected',
            'schema_version' => self::SCHEMA_VERSION,
        ];
    }

    public static function render_api_origin_field(): void
    {
        $settings = get_option(ODEI_QUANT_CONNECT_OPTION, []);
        $origin = is_array($settings) ? (string) ($settings['api_origin'] ?? '') : '';
        printf(
            '<input class="regular-text" type="url" name="%1$s[api_origin]" value="%2$s" placeholder="https://api.example.com" autocomplete="url" />',
            esc_attr(ODEI_QUANT_CONNECT_OPTION),
            esc_attr($origin)
        );
        echo '<p class="description">' . esc_html__(
            'The host must also be explicitly allowlisted with ODEI_QUANT_ALLOWED_API_HOSTS in wp-config.php. Do not enter broker credentials or API secrets here.',
            'odei-quant'
        ) . '</p>';
    }

    public static function render_settings_page(): void
    {
        if (!current_user_can('manage_options')) {
            wp_die(esc_html__('You are not allowed to manage ODEI Quant settings.', 'odei-quant'));
        }

        $settings = get_option(ODEI_QUANT_CONNECT_OPTION, []);
        $origin = is_array($settings) ? (string) ($settings['api_origin'] ?? '') : '';
        echo '<div class="wrap"><h1>' . esc_html__('ODEI Quant Connect', 'odei-quant') . '</h1>';
        echo '<p><strong>' . esc_html__('Connection status:', 'odei-quant') . '</strong> ';
        echo esc_html__('Not connected — secure site authorization is not yet configured.', 'odei-quant') . '</p>';
        echo '<form method="post" action="options.php">';
        settings_fields('odei_quant_connect');
        do_settings_sections('odei-quant-connect');
        submit_button();
        echo '</form>';
        if ($origin !== '') {
            echo '<p>' . esc_html__('Configured API origin:', 'odei-quant') . ' <code>' . esc_html($origin) . '</code></p>';
        }
        echo '</div>';
    }

    public static function register_routes(): void
    {
        register_rest_route(self::REST_NAMESPACE, '/status', [
            'methods' => WP_REST_Server::READABLE,
            'callback' => [self::class, 'rest_status'],
            'permission_callback' => static function (): bool {
                return current_user_can('manage_options');
            },
        ]);
    }

    public static function rest_status(WP_REST_Request $request): WP_REST_Response
    {
        $settings = get_option(ODEI_QUANT_CONNECT_OPTION, []);
        $origin = is_array($settings) ? (string) ($settings['api_origin'] ?? '') : '';

        return new WP_REST_Response([
            'plugin_version' => ODEI_QUANT_CONNECT_VERSION,
            'connection_state' => 'not_connected',
            'authenticated' => false,
            'api_origin_configured' => $origin !== '',
            'capabilities' => [
                'notice_board' => 'not_connected',
                'developer_platform' => 'not_connected',
                'woocommerce' => class_exists('WooCommerce') ? 'available_not_connected' : 'not_installed',
            ],
        ], 200);
    }

    /**
     * Bounded outbound transport for future authenticated API calls.
     * No public route invokes this until the OAuth site-linking contract ships.
     */
    private static function request_odei(string $path, array $body = []): array|WP_Error
    {
        $settings = get_option(ODEI_QUANT_CONNECT_OPTION, []);
        $origin = is_array($settings) ? (string) ($settings['api_origin'] ?? '') : '';
        $validated_origin = self::validated_api_origin($origin);

        if (
            $validated_origin === null
            || !preg_match('#^/(?!/)[A-Za-z0-9/_-]*$#D', $path)
            || preg_match('#(?:^|/)\\.\\.?(/|$)#', $path)
        ) {
            return new WP_Error('odei_invalid_destination', __('ODEI API destination is not allowlisted.', 'odei-quant'));
        }

        $url = $validated_origin . $path;
        $response = wp_safe_remote_post($url, [
            'timeout' => 8,
            'redirection' => 0,
            'limit_response_size' => self::MAX_RESPONSE_BYTES,
            'headers' => ['Accept' => 'application/json', 'Content-Type' => 'application/json'],
            'body' => wp_json_encode($body),
        ]);

        if (is_wp_error($response)) {
            return $response;
        }

        $status = wp_remote_retrieve_response_code($response);
        $raw = wp_remote_retrieve_body($response);
        if (strlen($raw) > self::MAX_RESPONSE_BYTES || $status < 200 || $status >= 300) {
            return new WP_Error('odei_upstream_error', __('ODEI API request failed.', 'odei-quant'), ['status' => $status]);
        }

        $decoded = json_decode($raw, true);
        return is_array($decoded)
            ? $decoded
            : new WP_Error('odei_invalid_response', __('ODEI API returned an invalid response.', 'odei-quant'));
    }
}

ODEI_Quant_Connect::boot();
