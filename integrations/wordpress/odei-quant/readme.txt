=== ODEI Quant Connect ===
Contributors: odeiquant
Tags: odei, quant, integrations, notice-board, developer-platform, woocommerce
Requires at least: 6.4
Tested up to: 6.9
Requires PHP: 8.1
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Connect a WordPress site to approved ODEI Quant ecosystem services.

== Description ==

ODEI Quant Connect is the official WordPress integration foundation for the ODEI Quant ecosystem.

This initial release provides:
* A native WordPress settings page.
* An administrator-only REST status endpoint.
* Versioned plugin settings initialization.
* HTTPS and explicit host-allowlist validation for the configured API origin.
* A bounded WordPress HTTP API transport foundation.

This release does not yet perform OAuth site linking, retrieve member data, publish Notice Board content, manage developer credentials, or synchronize WooCommerce records. The status endpoint deliberately reports the site as not connected until the authenticated connection protocol is implemented.

== Installation ==

1. Upload the odei-quant directory to /wp-content/plugins/.
2. Activate ODEI Quant Connect.
3. Configure the ODEI API host allowlist in wp-config.php before saving an API origin, for example:

   define( 'ODEI_QUANT_ALLOWED_API_HOSTS', array( 'api.your-approved-odei-host.example' ) );

4. Open Settings > ODEI Quant.

Do not add broker credentials, master API keys, or private signing secrets to WordPress settings.

== Security ==

* The status route requires the manage_options capability.
* A WordPress REST nonce is not treated as authorization.
* Outbound requests are HTTPS-only, host-allowlisted, bounded by timeout and response size, and do not follow redirects.
* No secrets are stored by this foundation release.
* OAuth site authorization and tenant-scoped permissions are not yet implemented.

== Changelog ==

= 0.1.0 =
* Initial plugin foundation. No authenticated ecosystem connection is included.
