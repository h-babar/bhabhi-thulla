const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// The optional Windows APK build keeps native intermediates in the monorepo.
// They are not JavaScript sources and must not enter Metro's file graph.
config.resolver.blockList = [
  ...[].concat(config.resolver.blockList || []),
  /[/\\]\.native-build[/\\]/,
  /[/\\]dist-online-android[/\\]/,
];

module.exports = config;
