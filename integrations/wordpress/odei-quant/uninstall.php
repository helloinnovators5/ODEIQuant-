<?php
/**
 * ODEI Quant Connect uninstall cleanup.
 *
 * @package ODEIQuantConnect
 */

if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

delete_option('odei_quant_connect_settings');
