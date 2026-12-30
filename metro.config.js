const fs = require('fs');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const realRoot = fs.realpathSync(__dirname);

const config = {
  projectRoot: realRoot,
  watchFolders: [realRoot],
  resolver: {
    unstable_enableSymlinks: true,
  },
};

module.exports = mergeConfig(getDefaultConfig(realRoot), config);
