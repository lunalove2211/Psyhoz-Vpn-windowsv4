module.exports = {
  API_BASE: 'https://psyhozvpn.24-7.ro',
  UPDATE_HOST_SUFFIX: 'psyhozvpn.24-7.ro',        // установщик обновления можно качать только отсюда
  SUB_HOSTS: ['psyholove.com.bot.nu'],              // подписки принимаем только с нашего домена
  SOCKS_PORT: 10125,
  HTTP_PORT: 10126,
  UA: 'PsyhozVPN/1.0 (Windows)',
  API_UA: 'PsyhozVPN-App',
  PING_TARGETS: [['cp.cloudflare.com', '/generate_204'], ['www.gstatic.com', '/generate_204'], ['connectivitycheck.gstatic.com', '/generate_204']],
  TELEGRAM: 'https://t.me/psyhozvpn',
  UPDATE_EVERY_SEC: 6 * 3600,
};
