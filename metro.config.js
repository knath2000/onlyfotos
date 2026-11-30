const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Keep the former LAN server's cache out of the bundle. `metro-config` no
// longer exports `exclusionList`, so append to the default resolver block list.
config.resolver.blockList = [...config.resolver.blockList, /\.server-cache[\\/].*/];

module.exports = config;
